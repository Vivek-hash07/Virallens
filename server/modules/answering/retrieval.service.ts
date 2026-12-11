import { getEmbeddings } from "../../ai/embeddings";
import { getVectorStore } from "../../ai/vector-store";
import { getLogger } from "../../lib/logger";
import type { ChunkMetadata } from "../ingestion/chunk-index";

export type RetrievedChunk = {
  chunkKey: string;
  text: string;
  distance: number;
  metadata: ChunkMetadata;
};

const DEFAULT_K = 8;
// Cosine distance (0 = identical). Passages beyond this are noise for
// text-embedding-3-small. The LLM still judges relevance among the rest.
const MAX_DISTANCE = 0.85;

/**
 * Vector search over the user's chunks.
 *
 * PRIVACY: the filter always pins userId AND restricts versionId to
 * `versionIds` (the current versions in the chat's scope, read from Postgres
 * at question time). Chunks of other users, superseded versions or
 * out-of-scope documents can't be returned, even if a cleanup failed.
 */
export async function searchChunks(params: {
  userId: string;
  versionIds: string[];
  query: string;
  k?: number;
}): Promise<RetrievedChunk[]> {
  if (params.versionIds.length === 0) return [];
  const startedAt = Date.now();

  const vector = await getEmbeddings().embedQuery(params.query);
  const results = await getVectorStore().similaritySearchVectorWithScore(
    vector,
    params.k ?? DEFAULT_K,
    {
      $and: [
        { userId: params.userId },
        { versionId: { $in: params.versionIds } },
      ],
    },
  );

  const chunks = results
    .map(([doc, distance]) => {
      const metadata = doc.metadata as ChunkMetadata;
      return {
        chunkKey: `${metadata.versionId}:${metadata.chunkIndex}`,
        text: doc.pageContent,
        distance,
        metadata,
      };
    })
    // Defence in depth: re-check the filter on what came back.
    .filter(
      (c) =>
        c.metadata.userId === params.userId &&
        params.versionIds.includes(c.metadata.versionId) &&
        c.distance <= MAX_DISTANCE,
    );

  getLogger("retrieval").debug(
    {
      results: results.length,
      kept: chunks.length,
      bestDistance: results[0]?.[1],
      ms: Date.now() - startedAt,
    },
    "vector search",
  );
  return chunks;
}
