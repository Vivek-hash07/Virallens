import type {
  DocumentVersion,
  FileType,
  IngestionStage,
  VersionStatus,
} from "../../db/schema";
import type { DocumentWithVersions } from "./documents.repository";

export type PublicVersion = {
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

export type PublicDocument = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  /** The version retrieval uses. Null until the first version is ready. */
  current: PublicVersion | null;
  /** The newest upload. Differs from `current` while it's processing or after it failed. */
  latest: PublicVersion | null;
  overview: {
    summary: string;
    keyTopics: string[];
    suggestedQuestions: string[];
  } | null;
  versions: PublicVersion[];
};

export function toPublicVersion(v: DocumentVersion): PublicVersion {
  return {
    id: v.id,
    versionNumber: v.versionNumber,
    fileName: v.fileName,
    fileType: v.fileType,
    sizeBytes: v.sizeBytes,
    status: v.status,
    stage: v.stage,
    error: v.error,
    pageCount: v.pageCount,
    chunkCount: v.chunkCount,
    createdAt: v.createdAt.toISOString(),
    processedAt: v.processedAt?.toISOString() ?? null,
  };
}

export function toPublicDocument(doc: DocumentWithVersions): PublicDocument {
  // Versions arrive newest first.
  const current = doc.versions.find((v) => v.id === doc.currentVersionId);
  const latest = doc.versions[0];

  return {
    id: doc.id,
    title: doc.title,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    current: current ? toPublicVersion(current) : null,
    latest: latest ? toPublicVersion(latest) : null,
    overview:
      current?.summary
        ? {
            summary: current.summary,
            keyTopics: current.keyTopics ?? [],
            suggestedQuestions: current.suggestedQuestions ?? [],
          }
        : null,
    versions: doc.versions.map(toPublicVersion),
  };
}
