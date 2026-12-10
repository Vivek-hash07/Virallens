import { ChatOpenRouter } from "@langchain/openrouter";
import { env } from "../config/env";

type ChatModelOptions = {
  /** Override the default model from OPENROUTER_CHAT_MODEL. */
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

/**
 * Chat model served through OpenRouter. Temperature defaults to 0: answers
 * must be grounded in the documents, not creative.
 */
export function getChatModel(options: ChatModelOptions = {}) {
  return new ChatOpenRouter(options.model ?? env.OPENROUTER_CHAT_MODEL, {
    apiKey: env.OPENROUTER_API_KEY,
    temperature: options.temperature ?? 0,
    maxTokens: options.maxTokens,
    siteUrl: env.APP_URL,
    siteName: "ViralLens Docs",
  });
}
