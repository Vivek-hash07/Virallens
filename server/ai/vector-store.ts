import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChromaClient } from "chromadb";
import { env } from "../config/env";
import { getLogger } from "../lib/logger";
import { getEmbeddings } from "./embeddings";

const chromaUrl = new URL(env.CHROMA_URL);

export const chromaClient = new ChromaClient({
  host: chromaUrl.hostname,
  port: chromaUrl.port
    ? Number(chromaUrl.port)
    : chromaUrl.protocol === "https:"
      ? 443
      : 80,
  ssl: chromaUrl.protocol === "https:",
});

let vectorStore: Chroma | null = null;

/**
 * The single Chroma collection that holds every user's chunks.
 *
 * PRIVACY INVARIANT: every chunk carries a `userId` in its metadata, and every
 * read or delete MUST filter on it. Never query this store without a userId
 * filter. Go through the retrieval module, which enforces this.
 */
export function getVectorStore(): Chroma {
  vectorStore ??= new Chroma(getEmbeddings(), {
    index: chromaClient,
    collectionName: env.CHROMA_COLLECTION,
    collectionMetadata: { "hnsw:space": "cosine" },
  });
  return vectorStore;
}

export async function pingChroma(): Promise<boolean> {
  try {
    await chromaClient.heartbeat();
    return true;
  } catch (err) {
    getLogger("chroma").warn(
      { err, url: env.CHROMA_URL },
      "Chroma is unreachable. Is `npm run chroma` running?",
    );
    return false;
  }
}
