import { randomUUID } from "node:crypto";
import { sha256Hex } from "../../lib/crypto";
import { HttpError, conflict, notFound } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import { clearMemory } from "../chats/chat-memory.service";
import { scrubAnswersCitingDocument } from "../chats/chats.repository";
import { deleteDocumentChunks } from "../ingestion/chunk-index";
import { enqueueIngestion } from "../ingestion/ingestion.queue";
import { buildStoragePath, deleteFile, saveFile } from "../storage/file-storage";
import * as repo from "./documents.repository";
import { toPublicDocument, type PublicDocument } from "./documents.types";
import { CANONICAL_MIME, detectFileType, titleFromFileName } from "./file-type";

export type UploadedFile = { originalName: string; buffer: Buffer };

const log = () => getLogger("documents");

export async function listDocuments(userId: string): Promise<PublicDocument[]> {
  const docs = await repo.listDocumentsWithVersions(userId);
  return docs.map(toPublicDocument);
}

export async function getDocument(
  userId: string,
  documentId: string,
): Promise<PublicDocument> {
  const doc = await repo.findDocumentWithVersions(userId, documentId);
  if (!doc) throw notFound("Document not found.");
  return toPublicDocument(doc);
}

/** Validates and stores an upload. Returns what the version row needs. */
async function prepareVersion(userId: string, file: UploadedFile) {
  const fileType = detectFileType(file.originalName, file.buffer);
  const contentHash = sha256Hex(file.buffer);

  const duplicate = await repo.findLiveVersionByHash(userId, contentHash);
  if (duplicate) {
    throw conflict(
      `You've already uploaded this exact file as "${duplicate.title}".`,
      "duplicate_file",
    );
  }

  const id = randomUUID();
  const storagePath = buildStoragePath(userId, id, fileType);
  await saveFile(storagePath, file.buffer);

  return {
    id,
    fileName: file.originalName.slice(0, 255),
    fileType,
    mimeType: CANONICAL_MIME[fileType],
    sizeBytes: file.buffer.length,
    contentHash,
    storagePath,
    status: "queued" as const,
  };
}

export async function uploadDocument(
  userId: string,
  file: UploadedFile,
): Promise<PublicDocument> {
  const version = await prepareVersion(userId, file);
  try {
    const { document } = await repo.createDocumentWithVersion(
      userId,
      titleFromFileName(file.originalName),
      version,
    );
    log().info(
      {
        documentId: document.id,
        versionId: version.id,
        fileType: version.fileType,
        bytes: version.sizeBytes,
      },
      "document uploaded",
    );
    enqueueIngestion(version.id);
    return getDocument(userId, document.id);
  } catch (err) {
    await deleteFile(version.storagePath);
    throw err;
  }
}

export async function uploadNewVersion(
  userId: string,
  documentId: string,
  file: UploadedFile,
): Promise<PublicDocument> {
  const existing = await repo.findDocumentWithVersions(userId, documentId);
  if (!existing) throw notFound("Document not found.");

  const version = await prepareVersion(userId, file);
  try {
    const created = await repo.createNextVersion(userId, documentId, version);
    if (!created) throw notFound("Document not found.");
    log().info(
      {
        documentId,
        versionId: created.id,
        versionNumber: created.versionNumber,
        bytes: created.sizeBytes,
      },
      "new document version uploaded",
    );
    enqueueIngestion(created.id);
    return getDocument(userId, documentId);
  } catch (err) {
    await deleteFile(version.storagePath);
    throw err;
  }
}

/** Re-runs ingestion for a document's newest version after it failed. */
export async function retryIngestion(
  userId: string,
  documentId: string,
): Promise<PublicDocument> {
  const doc = await repo.findDocumentWithVersions(userId, documentId);
  if (!doc) throw notFound("Document not found.");

  const latest = doc.versions[0];
  if (!latest || latest.status !== "failed") {
    throw conflict("There's nothing to retry for this document.", "not_failed");
  }
  if (!latest.storagePath) {
    throw conflict(
      "The original file is no longer stored. Upload it again.",
      "file_missing",
    );
  }

  await repo.updateVersion(latest.id, {
    status: "queued",
    stage: null,
    error: null,
  });
  log().info({ documentId, versionId: latest.id }, "ingestion retry requested");
  enqueueIngestion(latest.id);
  return getDocument(userId, documentId);
}

/**
 * Deletes a document and everything derived from it: vector chunks (all
 * versions), stored files and database rows.
 *
 * Chunks are deleted first: if the vector store is unreachable, the whole
 * delete fails and can be retried, instead of reporting success while
 * searchable chunks remain.
 */
export async function deleteDocument(
  userId: string,
  documentId: string,
): Promise<void> {
  const doc = await repo.findDocumentWithVersions(userId, documentId);
  if (!doc) throw notFound("Document not found.");

  try {
    await deleteDocumentChunks(userId, documentId);
  } catch (err) {
    log().error({ err, documentId }, "vector store delete failed");
    throw new HttpError(
      503,
      "We couldn't delete this document right now. Please try again.",
      "delete_failed",
    );
  }

  const versions = await repo.deleteDocument(userId, documentId);
  if (!versions) throw notFound("Document not found.");

  // Answers that quoted this document are derived data too.
  const affectedChats = await scrubAnswersCitingDocument(userId, documentId);
  await Promise.all(affectedChats.map((id) => clearMemory(id)));

  const results = await Promise.allSettled(
    versions
      .filter((v) => v.storagePath)
      .map((v) => deleteFile(v.storagePath!)),
  );
  const failedFiles = results.filter((r) => r.status === "rejected").length;
  if (failedFiles > 0) {
    log().error({ documentId, failedFiles }, "failed to delete stored files");
  }

  log().info(
    { documentId, versions: versions.length, scrubbedChats: affectedChats.length },
    "document deleted (rows, chunks, files and answers citing it)",
  );
}
