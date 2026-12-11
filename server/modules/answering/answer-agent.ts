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
import { isStructuredOutputError } from "./answer-fallback";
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
 *   ModelRetry      retry transient provider errors; rethrow the rest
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
    // handleError: false. By default, an invalid structured answer makes
    // LangChain retry with Command({ goto: "model_request" }), but the model
    // node also has a fixed edge to the afterModel middleware. Both branches
    // run, and with more than one afterModel middleware (PII ×4, call limit)
    // the graph crashes with InvalidUpdateError on "jumpTo" (langchain 1.6.11).
    // Instead, the error is thrown (modelRetry passes it through) and
    // answering.service retries once without the agent (answer-fallback.ts).
    responseFormat: toolStrategy(answerDraftSchema, { handleError: false }),
    middleware: [
      createInputGuardMiddleware(ctx),
      ...createPiiMiddleware(),
      modelCallLimitMiddleware({
        runLimit: MAX_MODEL_CALLS_PER_QUESTION,
        exitBehavior: "end",
      }),
      modelRetryMiddleware({
        maxRetries: 2,
        initialDelayMs: 500,
        // Retry transient provider errors. A rejected structured answer
        // would just repeat at temperature 0: it goes straight to the
        // fallback instead (answering.service).
        retryOn: (err) => !isStructuredOutputError(err),
        // Throw once retries are used up, instead of ending the run with an
        // error text as the model's message.
        onFailure: "error",
      }),
      createOutputGuardMiddleware(ctx),
    ],
  });
}
