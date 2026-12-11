import type { FileType } from "../../db/schema";
import { HttpError, notFound } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import { maskPii } from "../guardrails/pii.rules";
import { parseDocument } from "../ingestion/parsers";
import { loadFile } from "../storage/file-storage";
import * as repo from "./documents.repository";
import { CANONICAL_MIME } from "./file-type";

export type DocumentContent = {
  documentId: string;
  versionId: string;
  versionNumber: number;
  title: string;
  fileName: string;
  fileType: FileType;
  pageCount: number | null;
  /** Same parsed text the chunks (and therefore citations) were built from. */
  sections: Array<{ page: number | null; text: string }>;
};

// Parsing a long PDF takes a moment, so keep the last few results. Keyed by
// version id: a new version gets a new key, and deleted documents fall out
// as new entries arrive (and are unreachable anyway, since every read checks
// ownership first).
const CACHE_LIMIT = 20;
const cache = new Map<string, DocumentContent["sections"]>();

const log = () => getLogger("documents");

async function currentVersionOf(userId: string, documentId: string) {
  const doc = await repo.findDocumentWithVersions(userId, documentId);
  if (!doc) throw notFound("Document not found.");
  const version = doc.versions.find((v) => v.id === doc.currentVersionId);
  if (!version) {
    throw new HttpError(409, "This document is still being processed.", "not_ready");
  }
  if (!version.storagePath) {
    throw new HttpError(410, "The original file for this document is no longer stored.", "file_missing");
  }
  return { doc, version, storagePath: version.storagePath };
}

/**
 * The current version's text, page by page, for the document reader.
 * PII is masked with the same rules as citations, so highlighted quotes
 * match exactly what the answer showed.
 */
export async function getDocumentContent(
  userId: string,
  documentId: string,
): Promise<DocumentContent> {
  const { doc, version, storagePath } = await currentVersionOf(userId, documentId);

  let sections = cache.get(version.id);
  if (!sections) {
    const startedAt = Date.now();
    const parsed = await parseDocument(version.fileType, await loadFile(storagePath));
    sections = parsed.sections.map((s) => ({ page: s.page, text: maskPii(s.text) }));
    cache.set(version.id, sections);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    log().debug(
      { documentId, versionId: version.id, sections: sections.length, ms: Date.now() - startedAt },
      "document content parsed for reader",
    );
  }

  return {
    documentId: doc.id,
    versionId: version.id,
    versionNumber: version.versionNumber,
    title: doc.title,
    fileName: version.fileName,
    fileType: version.fileType,
    pageCount: version.pageCount,
    sections,
  };
}

/** The original uploaded file of the current version. */
export async function getOriginalFile(userId: string, documentId: string) {
  const { version, storagePath } = await currentVersionOf(userId, documentId);
  return {
    data: await loadFile(storagePath),
    mimeType: CANONICAL_MIME[version.fileType],
    fileName: version.fileName,
  };
}
