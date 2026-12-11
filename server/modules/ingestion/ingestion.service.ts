import { getLogger } from "../../lib/logger";
import * as documentsRepo from "../documents/documents.repository";
import { deleteVersionChunks } from "./chunk-index";
import { ingestionGraph, VersionGoneError } from "./ingestion.graph";
import { IngestionError } from "./parsers";

const GENERIC_FAILURE =
  "We couldn't process this file. Try again, or upload a different copy.";

const log = () => getLogger("ingestion");

/**
 * Runs the ingestion graph for one document version and records the
 * outcome. Never throws: failures are written to the version row, where the
 * UI shows them.
 */
export async function ingestVersion(versionId: string): Promise<void> {
  const version = await documentsRepo.findVersion(versionId);
  if (!version) {
    log().debug({ versionId }, "version deleted before ingestion started");
    return;
  }
  if (version.status !== "queued" && version.status !== "processing") {
    log().debug(
      { versionId, status: version.status },
      "version not pending, skipping",
    );
    return;
  }
  if (!version.storagePath) {
    await documentsRepo.updateVersion(versionId, {
      status: "failed",
      stage: null,
      error: GENERIC_FAILURE,
    });
    return;
  }

  const documentTitle =
    (await documentsRepo.findDocumentTitle(version.documentId)) ??
    version.fileName;
  const startedAt = Date.now();
  const context = {
    versionId,
    documentId: version.documentId,
    userId: version.userId,
  };

  await documentsRepo.updateVersion(versionId, {
    status: "processing",
    error: null,
  });
  log().info(
    { ...context, fileType: version.fileType, bytes: version.sizeBytes },
    "ingestion started",
  );

  try {
    await ingestionGraph.invoke(
      {
        versionId,
        userId: version.userId,
        documentId: version.documentId,
        documentTitle,
        fileName: version.fileName,
        fileType: version.fileType,
        storagePath: version.storagePath,
      },
      {
        runName: "ingest_document",
        tags: ["ingestion"],
        metadata: { versionId, fileType: version.fileType },
      },
    );
    log().info({ ...context, ms: Date.now() - startedAt }, "ingestion finished");
  } catch (err) {
    // Never leave half-indexed chunks behind.
    await deleteVersionChunks(version.userId, versionId).catch((cleanupErr) =>
      log().error(
        { err: cleanupErr, versionId },
        "failed to clean up chunks after ingestion error",
      ),
    );

    if (err instanceof VersionGoneError) {
      log().info(context, "version deleted during ingestion, chunks cleaned up");
      return;
    }

    const userMessage =
      err instanceof IngestionError ? err.userMessage : GENERIC_FAILURE;
    if (err instanceof IngestionError) {
      log().info({ ...context, reason: err.userMessage }, "ingestion rejected file");
    } else {
      log().error({ ...context, err }, "ingestion failed");
    }
    await documentsRepo.updateVersion(versionId, {
      status: "failed",
      stage: null,
      error: userMessage,
    });
  }
}
