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

export type DocumentContent = {
  documentId: string;
  versionId: string;
  versionNumber: number;
  title: string;
  fileName: string;
  fileType: FileType;
  pageCount: number | null;
  sections: Array<{ page: number | null; text: string }>;
};

export const documentContentKey = (documentId: string) =>
  `/api/documents/${documentId}/content`;

export async function getDocumentContent(documentId: string): Promise<DocumentContent> {
  const { content } = await apiFetch<{ content: DocumentContent }>(
    documentContentKey(documentId),
  );
  return content;
}

/** The original upload, for the browser's own viewer (PDFs open at `page`). */
export function originalFileUrl(documentId: string, page?: number | null): string {
  return `/api/documents/${documentId}/file${page ? `#page=${page}` : ""}`;
}

/** Reader link that scrolls to and highlights a cited passage. */
export function readerUrl(
  documentId: string,
  cite?: {
    page?: number | null;
    quote?: string;
    versionId?: string;
    /** Where the reader's back button returns to, e.g. the chat it was opened from. */
    from?: string;
  },
): string {
  const params = new URLSearchParams();
  if (cite?.from) params.set("from", cite.from);
  if (cite?.page) params.set("page", String(cite.page));
  if (cite?.quote) params.set("q", cite.quote.slice(0, 300));
  if (cite?.versionId) params.set("v", cite.versionId);
  const query = params.toString();
  return `/documents/${documentId}${query ? `?${query}` : ""}`;
}
