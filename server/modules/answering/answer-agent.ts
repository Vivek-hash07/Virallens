import {
  createAgent,
  modelCallLimitMiddleware,
  modelRetryMiddleware,
  toolStrategy,
} from "langchain";
import { getChatModel } from "../../ai/models";
import { createInputGuardMiddleware } from "../guardrails/input-guard.middleware";
import { createOutputGuardMiddleware } from "../guardrails/output-guard.middleware";
import { createPiiMiddleware } from "../guardrails/pii.middleware";
import { answerDraftSchema } from "./answer.llm-schemas";
import { buildAnswerSystemPrompt } from "./answer.prompt";
import type { AnswerRunContext } from "./answering.types";
import { createSearchDocumentsTool } from "./search-documents.tool";

// Business rule: a bounded amount of work per question (searches plus the
// final answer). It stops runaway tool loops and caps cost.
const MAX_MODEL_CALLS_PER_QUESTION = 6;

/**
 * Builds the answer agent for one question (LangChain `createAgent`).
 *
 * Middleware order:
 *   InputGuardrail  beforeAgent: injection, harm and scope checks; may end the run
 *   PII (×4)        redact or mask PII in input, tool results and output
 *   ModelCallLimit  business rule: cap model calls per question
 *   ModelRetry      retry transient model or provider errors
 *   OutputGuardrail afterAgent: verify citations and groundedness, mask PII
 *
 * Everything is built per question and bound to that question's context, so
 * no state is shared between users or requests.
 */
export function buildAnswerAgent(ctx: AnswerRunContext) {
  return createAgent({
    model: getChatModel({ maxTokens: 1500 }),
    tools: [createSearchDocumentsTool(ctx)],
    systemPrompt: buildAnswerSystemPrompt(ctx.documents),
    responseFormat: toolStrategy(answerDraftSchema),
    middleware: [
      createInputGuardMiddleware(ctx),
      ...createPiiMiddleware(),
      modelCallLimitMiddleware({
        runLimit: MAX_MODEL_CALLS_PER_QUESTION,
        exitBehavior: "end",
      }),
      modelRetryMiddleware({ maxRetries: 2, initialDelayMs: 500 }),
      createOutputGuardMiddleware(ctx),
    ],
  });
}
