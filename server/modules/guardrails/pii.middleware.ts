import { piiMiddleware } from "langchain";
import { PII_RULES } from "./pii.rules";

/**
 * LangChain PII middleware for the answer agent: one instance per rule in
 * PII_RULES, applied to
 *  - input:        the user's latest message, before each model call
 *  - tool results: retrieved document passages, before the model reads them
 *  - output:       the model's messages, after each model call
 *
 * The questions were already scrubbed before storage (scrubUserInput), so the
 * input pass is defence in depth: it also covers messages from memory.
 */
export function createPiiMiddleware() {
  return PII_RULES.map((rule) =>
    piiMiddleware(rule.piiType, {
      strategy: rule.strategy,
      detector: rule.detector,
      applyToInput: true,
      applyToToolResults: true,
      applyToOutput: true,
    }),
  );
}
