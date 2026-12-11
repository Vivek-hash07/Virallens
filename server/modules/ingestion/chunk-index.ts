import { Document } from "@langchain/core/documents";
import { getEmbeddings } from "../../ai/embeddings";
import { getVectorStore } from "../../ai/vector-store";
import { getLogger } from "../../lib/logger";
import type { Chunk } from "./chunker";

/**
 * The only module that writes to or deletes from the Chroma collection.
 *
 * Every chunk is stored with metadata { userId, documentId, versionId, ... },
 * and every delete is scoped by userId as well as the document or version,
 * so one user's operation can never touch another user's chunks.
 */

export type ChunkMetadata = {
  userId: string;
  documentId: string;
  versionId: string;
  documentTitle: string;
  fileName: string;
  chunkIndex: number;
  /** 1-based page, or -1 when the format has no pages (Chroma has no null). */
  page: number;
  heading: string;
};

const UPSERT_BATCH = 128;
const log = () => getLogger("chunk-index");

type IndexInput = {
  userId: string;
  documentId: string;
  versionId: string;
  documentTitle: string;
  fileName: string;
  chunks: Chunk[];
};

/** Embeds and stores chunks in batches. Returns the number stored. */
export async function indexChunks(input: IndexInput): Promise<number> {
  const store = getVectorStore();
  const embeddings = getEmbeddings();
  let stored = 0;

  for (let i = 0; i < input.chunks.length; i += UPSERT_BATCH) {
    const batch = input.chunks.slice(i, i + UPSERT_BATCH);
    const startedAt = Date.now();

    const vectors = await embeddings.embedDocuments(
      batch.map((chunk) => chunk.embedText),
    );

    const documents = batch.map(
      (chunk) =>
        new Document<ChunkMetadata>({
          pageContent: chunk.text,
          metadata: {
            userId: input.userId,
            documentId: input.documentId,
            versionId: input.versionId,
            documentTitle: input.documentTitle,
            fileName: input.fileName,
            chunkIndex: chunk.chunkIndex,
            page: chunk.page ?? -1,
            heading: chunk.heading ?? "",
          },
        }),
    );

    // Deterministic ids make retries idempotent: re-running ingestion for a
    // version overwrites its chunks instead of duplicating them.
    await store.addVectors(vectors, documents, {
      ids: batch.map((chunk) => `${input.versionId}:${chunk.chunkIndex}`),
    });

    stored += batch.length;
    log().debug(
      {
        versionId: input.versionId,
        batch: Math.floor(i / UPSERT_BATCH) + 1,
        chunks: batch.length,
        ms: Date.now() - startedAt,
      },
      "embedded and stored chunk batch",
    );
  }

  return stored;
}

export async function deleteVersionChunks(
  userId: string,
  versionId: string,
): Promise<void> {
  await getVectorStore().delete({
    filter: { $and: [{ userId }, { versionId }] },
  });
  log().info({ versionId }, "deleted version chunks from vector store");
}

export async function deleteDocumentChunks(
  userId: string,
  documentId: string,
): Promise<void> {
  await getVectorStore().delete({
    filter: { $and: [{ userId }, { documentId }] },
  });
  log().info({ documentId }, "deleted document chunks from vector store");
}
