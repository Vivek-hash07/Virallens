import { env } from "../config/env";

/**
 * LangSmith tracing is configured through environment variables that the
 * LangChain SDKs read directly. Tracing turns on automatically when
 * LANGSMITH_API_KEY is set, unless LANGSMITH_TRACING=false.
 *
 * Privacy note: traces include prompt text, so retrieved document excerpts
 * are sent to LangSmith. Set LANGSMITH_TRACING=false to keep them local.
 */
export function configureTracing(): boolean {
  const enabled =
    Boolean(env.LANGSMITH_API_KEY) && env.LANGSMITH_TRACING !== "false";

  process.env.LANGSMITH_TRACING = enabled ? "true" : "false";
  process.env.LANGSMITH_PROJECT = env.LANGSMITH_PROJECT;

  return enabled;
}
