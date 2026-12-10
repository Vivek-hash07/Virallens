import { OpenAIEmbeddings } from "@langchain/openai";
import { env } from "../config/env";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

let embeddings: OpenAIEmbeddings | null = null;

/**
 * Embedding model served through OpenRouter's OpenAI-compatible
 * /embeddings endpoint. @langchain/openrouter has no embeddings class, so
 * we use the OpenAI client pointed at OpenRouter.
 */
export function getEmbeddings(): OpenAIEmbeddings {
  embeddings ??= new OpenAIEmbeddings({
    model: env.OPENROUTER_EMBEDDING_MODEL,
    apiKey: env.OPENROUTER_API_KEY,
    batchSize: 64,
    configuration: { baseURL: OPENROUTER_BASE_URL },
  });
  return embeddings;
}
