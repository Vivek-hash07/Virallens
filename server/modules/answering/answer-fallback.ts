import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { MultipleStructuredOutputsError, StructuredOutputParsingError } from "langchain";
import { getChatModel } from "../../ai/models";
import { getLogger } from "../../lib/logger";
import { answerDraftSchema, type AnswerDraft } from "./answer.llm-schemas";
import { buildFallbackSystemPrompt } from "./answer.prompt";
import type { AnswerRunContext } from "./answering.types";

const log = () => getLogger("answering");

const STRUCTURED_OUTPUT_ERRORS = new Set([
  StructuredOutputParsingError.name,
  MultipleStructuredOutputsError.name,
]);

/** True when the agent's final structured answer was rejected (invalid or duplicated). */
export function isStructuredOutputError(err: unknown): boolean {
  if (err instanceof StructuredOutputParsingError || err instanceof MultipleStructuredOutputsError) {
    return true;
  }
  // langchain ships CommonJS and ESM builds. If both get loaded, the error
  // comes from the other copy and `instanceof` fails. These classes don't set
  // `name`, so compare the constructor name instead.
  const ctor = (err as { constructor?: { name?: string } } | null)?.constructor?.name;
  return ctor !== undefined && STRUCTURED_OUTPUT_ERRORS.has(ctor);
}

/**
 * Second attempt at the final answer, after the agent's own one was rejected.
 *
 * One direct structured-output call over the passages the agent already
 * retrieved (ctx.sources, PII-masked, with the same S1, S2, … ids). There is
 * no tool loop and no middleware graph, so it can't hit the agent's retry
 * problem (see answer-agent.ts). The draft then goes through the same output
 * guardrail (verifyDraft) as any agent answer.
 */
export async function draftFromRetrievedPassages(
  ctx: AnswerRunContext,
  questionMessage: HumanMessage,
  signal: AbortSignal,
): Promise<AnswerDraft> {
  if (ctx.sources.size === 0) {
    return { outcome: "not_found", answer: "", citations: [] };
  }

  const passages = [...ctx.sources.values()]
    .map((source) => {
      const attrs = [
        `id="${source.sourceId}"`,
        `document="${source.documentTitle.replace(/"/g, "'")}"`,
        source.page ? `page="${source.page}"` : null,
        source.heading ? `section="${source.heading.replace(/"/g, "'")}"` : null,
      ]
        .filter(Boolean)
        .join(" ");
      return `<passage ${attrs}>\n${source.text}\n</passage>`;
    })
    .join("\n\n");

  const startedAt = Date.now();
  const model = getChatModel({ maxTokens: 1500 }).withStructuredOutput(
    answerDraftSchema,
    { name: "answer_draft" },
  );
  const draft = await model.invoke(
    [
      new SystemMessage(buildFallbackSystemPrompt()),
      new HumanMessage(`<passages>\n${passages}\n</passages>\n\n${questionMessage.content}`),
    ],
    { runName: "answer_fallback", tags: ["answering"], signal },
  );
  log().info(
    {
      conversationId: ctx.conversationId,
      sources: ctx.sources.size,
      outcome: draft.outcome,
      ms: Date.now() - startedAt,
    },
    "fallback answer drafted",
  );
  return draft;
}
