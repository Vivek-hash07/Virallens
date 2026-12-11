import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { documents } from "./documents";
import { users } from "./users";

export const fileTypeEnum = pgEnum("file_type", ["pdf", "docx", "txt"]);

/**
 * queued      uploaded, waiting for the ingestion queue
 * processing  parse → chunk → embed → summarize in progress (see `stage`)
 * ready       chunks are in Chroma. Searchable if this is the current version.
 * failed      ingestion failed. `error` holds a user-facing reason.
 * superseded  a newer version became current. Chunks and file are deleted.
 */
export const versionStatusEnum = pgEnum("version_status", [
  "queued",
  "processing",
  "ready",
  "failed",
  "superseded",
]);

export const ingestionStageEnum = pgEnum("ingestion_stage", [
  "parsing",
  "chunking",
  "embedding",
  "summarizing",
  "finalizing",
]);

export const documentVersions = pgTable(
  "document_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references((): AnyPgColumn => documents.id, { onDelete: "cascade" }),
    // Denormalized owner, so every query can be scoped by user directly.
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),

    fileName: text("file_name").notNull(),
    fileType: fileTypeEnum("file_type").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    contentHash: text("content_hash").notNull(),
    // Path relative to UPLOAD_DIR. Null once the file has been deleted.
    storagePath: text("storage_path"),

    status: versionStatusEnum("status").notNull().default("queued"),
    stage: ingestionStageEnum("stage"),
    error: text("error"),

    pageCount: integer("page_count"),
    chunkCount: integer("chunk_count"),
    charCount: integer("char_count"),

    // Orientation aids for documents the user didn't write.
    summary: text("summary"),
    keyTopics: jsonb("key_topics").$type<string[]>(),
    suggestedQuestions: jsonb("suggested_questions").$type<string[]>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [
    unique("document_versions_document_version_unique").on(
      table.documentId,
      table.versionNumber,
    ),
    index("document_versions_user_id_idx").on(table.userId),
    index("document_versions_status_idx").on(table.status),
  ],
);

export type DocumentVersion = typeof documentVersions.$inferSelect;
export type NewDocumentVersion = typeof documentVersions.$inferInsert;
export type FileType = (typeof fileTypeEnum.enumValues)[number];
export type VersionStatus = (typeof versionStatusEnum.enumValues)[number];
export type IngestionStage = (typeof ingestionStageEnum.enumValues)[number];
