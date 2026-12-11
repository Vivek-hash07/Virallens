import { loadEnvConfig } from "@next/env";
import { z } from "zod";

// Load .env files the same way Next.js does, so the Express server and the
// Next.js app always see identical configuration.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  // Defaults to "debug" in development and "info" in production.
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .optional(),
  APP_URL: z.url().default("http://localhost:3000"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Auth
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // AI (OpenRouter serves both chat and embedding models)
  OPENROUTER_API_KEY: z.string().min(1, "OPENROUTER_API_KEY is required"),
  OPENROUTER_CHAT_MODEL: z.string().default("openai/gpt-4.1-mini"),
  OPENROUTER_EMBEDDING_MODEL: z
    .string()
    .default("openai/text-embedding-3-small"),
  // Model for the input guardrail and groundedness checks (defaults to the chat model).
  GUARDRAIL_MODEL: z.string().optional(),

  // Vector store
  CHROMA_URL: z.url().default("http://localhost:8000"),
  CHROMA_COLLECTION: z.string().default("document_chunks"),

  // Chat memory cache (Redis from docker-compose; Postgres is the source of truth)
  REDIS_URL: z.string().default("redis://localhost:6380"),
  CHAT_MEMORY_WINDOW: z.coerce.number().int().positive().default(20),

  // Uploads and ingestion
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(25),
  INGESTION_CONCURRENCY: z.coerce.number().int().positive().default(2),

  // Observability
  LANGSMITH_API_KEY: z.string().optional(),
  LANGSMITH_PROJECT: z.string().default("virallens"),
  LANGSMITH_TRACING: z.enum(["true", "false"]).optional(),
});

// Treat empty values (e.g. `LOG_LEVEL=` copied from .env.example) as unset,
// so defaults apply instead of failing validation.
const rawEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== ""),
);

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  // The logger needs validated env, so this one message goes to console.
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

export const isProduction = env.NODE_ENV === "production";

export const isGoogleAuthConfigured = Boolean(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
);
