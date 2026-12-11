import { env } from "../../config/env";
import { getLogger, logger } from "../../lib/logger";
import { requestContext } from "../../lib/request-context";
import * as documentsRepo from "../documents/documents.repository";
import { ingestVersion } from "./ingestion.service";

/**
 * In-process ingestion queue with bounded concurrency.
 *
 * Uploads return immediately and ingestion runs in the background. The
 * database is the durable record: on startup, versions left `queued` or
 * `processing` are queued again, so a restart loses no work. A
 * multi-instance deployment would swap this for a real job queue (e.g.
 * BullMQ on the Redis we already run).
 */

const pending: string[] = [];
const active = new Set<string>();
const log = () => getLogger("ingestion-queue");

export function enqueueIngestion(versionId: string): void {
  if (active.has(versionId) || pending.includes(versionId)) return;
  pending.push(versionId);
  log().debug(
    { versionId, pending: pending.length, active: active.size },
    "ingestion queued",
  );
  pump();
}

function pump(): void {
  while (active.size < env.INGESTION_CONCURRENCY && pending.length > 0) {
    const versionId = pending.shift()!;
    active.add(versionId);
    // Run outside the upload request's context: the job outlives the
    // request, and its logs should not carry that request's id.
    requestContext.exit(() => {
      void ingestVersion(versionId)
        .catch((err) =>
          logger.error({ err, versionId }, "unexpected ingestion crash"),
        )
        .finally(() => {
          active.delete(versionId);
          pump();
        });
    });
  }
}

export async function resumeUnfinishedIngestions(): Promise<void> {
  const ids = await documentsRepo.listUnfinishedVersionIds();
  if (ids.length > 0) {
    log().info({ count: ids.length }, "resuming unfinished ingestions");
  }
  ids.forEach(enqueueIngestion);
}

export function ingestionQueueStats() {
  return { pending: pending.length, active: active.size };
}
