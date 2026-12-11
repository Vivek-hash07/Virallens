import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env";
import { getLogger } from "../../lib/logger";

/**
 * Stores original uploads on local disk under UPLOAD_DIR:
 *   <userId>/<versionId>.<ext>
 * We keep originals so a failed ingestion can be retried. They are deleted
 * when a version is superseded or its document is deleted.
 *
 * Swap this module for S3 or GCS in a multi-instance deployment. The rest of
 * the app only calls these four functions.
 */

const root = path.resolve(env.UPLOAD_DIR);
const log = () => getLogger("storage");

function resolveSafe(relativePath: string): string {
  const absolute = path.resolve(root, relativePath);
  // Defence in depth: paths are built by us, but never escape the root.
  if (!absolute.startsWith(root + path.sep)) {
    throw new Error("Storage path escapes upload directory");
  }
  return absolute;
}

export function buildStoragePath(
  userId: string,
  versionId: string,
  extension: string,
): string {
  return path.join(userId, `${versionId}.${extension}`);
}

export async function saveFile(
  relativePath: string,
  data: Buffer,
): Promise<void> {
  const absolute = resolveSafe(relativePath);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, data, { mode: 0o600 });
  log().debug({ path: relativePath, bytes: data.length }, "file saved");
}

export async function loadFile(relativePath: string): Promise<Buffer> {
  return readFile(resolveSafe(relativePath));
}

/** Deletes a stored file. Missing files are ignored, so it's safe to retry. */
export async function deleteFile(relativePath: string): Promise<void> {
  await rm(resolveSafe(relativePath), { force: true });
  log().debug({ path: relativePath }, "file deleted");
}
