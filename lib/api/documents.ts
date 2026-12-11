import { apiFetch } from "./client";

export type FileType = "pdf" | "docx" | "txt";
export type VersionStatus =
  | "queued"
  | "processing"
  | "ready"
  | "failed"
  | "superseded";
export type IngestionStage =
  | "parsing"
  | "chunking"
  | "embedding"
  | "summarizing"
  | "finalizing";

export type DocumentVersion = {
  id: string;
  versionNumber: number;
  fileName: string;
  fileType: FileType;
  sizeBytes: number;
  status: VersionStatus;
  stage: IngestionStage | null;
  error: string | null;
  pageCount: number | null;
  chunkCount: number | null;
  createdAt: string;
  processedAt: string | null;
};

export type DocumentOverview = {
  summary: string;
  keyTopics: string[];
  suggestedQuestions: string[];
};

export type LibraryDocument = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  current: DocumentVersion | null;
  latest: DocumentVersion | null;
  overview: DocumentOverview | null;
  versions: DocumentVersion[];
};

export const DOCUMENTS_KEY = "/api/documents";

export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt"] as const;
export const MAX_UPLOAD_MB = 25;

export async function listDocuments(): Promise<LibraryDocument[]> {
  const { documents } = await apiFetch<{ documents: LibraryDocument[] }>(
    DOCUMENTS_KEY,
  );
  return documents;
}

export async function deleteDocument(documentId: string): Promise<void> {
  await apiFetch<void>(`/api/documents/${documentId}`, { method: "DELETE" });
}

export async function retryDocument(
  documentId: string,
): Promise<LibraryDocument> {
  const { document } = await apiFetch<{ document: LibraryDocument }>(
    `/api/documents/${documentId}/retry`,
    { method: "POST" },
  );
  return document;
}

/** True while the newest upload of a document is still being processed. */
export function isProcessing(doc: LibraryDocument): boolean {
  return doc.latest?.status === "queued" || doc.latest?.status === "processing";
}

/** "Q3 report.final.pdf" → "Q3 report.final" (mirrors the server). */
export function titleFromFileName(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return (dot > 0 ? fileName.slice(0, dot) : fileName).trim();
}
