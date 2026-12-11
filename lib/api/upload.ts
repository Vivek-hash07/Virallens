import { clientLogger } from "../logger";
import { ApiError } from "./client";
import type { LibraryDocument } from "./documents";

type UploadOptions = {
  file: File;
  /** Upload as a new version of this document instead of a new document. */
  documentId?: string;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

/**
 * Multipart upload with progress. Uses XMLHttpRequest because fetch() can't
 * report upload progress in browsers yet.
 */
export function uploadDocument({
  file,
  documentId,
  onProgress,
  signal,
}: UploadOptions): Promise<LibraryDocument> {
  const url = documentId
    ? `/api/documents/${documentId}/versions`
    : "/api/documents";

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.responseType = "json";

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };

    xhr.onload = () => {
      const body = xhr.response as
        | { document?: LibraryDocument; error?: { message?: string; code?: string } }
        | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.document) {
        resolve(body.document);
        return;
      }
      const requestId = xhr.getResponseHeader("x-request-id") ?? undefined;
      const error = new ApiError(
        xhr.status,
        body?.error?.message ?? "Upload failed. Please try again.",
        body?.error?.code,
        {},
        requestId,
      );
      if (xhr.status >= 500) {
        clientLogger.error("upload failed", { status: xhr.status, requestId });
      }
      reject(error);
    };

    xhr.onerror = () =>
      reject(new ApiError(0, "Upload failed. Check your connection."));
    xhr.onabort = () => reject(new ApiError(0, "Upload cancelled.", "aborted"));
    signal?.addEventListener("abort", () => xhr.abort());

    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
