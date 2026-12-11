import { createMiddleware } from "langchain";
import { getLogger } from "../../lib/logger";
import type { AnswerDraft } from "../answering/answer.llm-schemas";
import type { AnswerRunContext, FinalAnswer } from "../answering/answering.types";
import { checkCitations, stripMarkers } from "./citation-check";
import { judgeGroundedness } from "./groundedness";
import { maskPii } from "./pii.rules";

const UNVERIFIED_MESSAGE =
  "I found passages that may be related, but I couldn't verify an answer from them, so I won't guess. Check the closest passages below, or try rephrasing your question.";

const NOT_FOUND_FALLBACK =
  "I couldn't find this in your documents.";

const log = () => getLogger("output-guard");

/**
 * Output guardrail: decides what the user actually sees. Applies, in order:
 *  1. Business rules on the outcome: "not_found" and "clarify" show no sources.
 *  2. Citation integrity (deterministic): only quotes found verbatim in a
 *     passage retrieved in this run survive. Markers are renumbered.
 *  3. No verified citation means no answer (outcome "unverified").
 *  4. Groundedness (LLM judge): claims must follow from the cited passages,
 *     otherwise "unverified". The closest passages stay visible so the user
 *     can check them.
 *  5. PII masking of everything displayed.
 */
export async function verifyDraft(
  draft: AnswerDraft,
  ctx: AnswerRunContext,
): Promise<FinalAnswer> {
  if (draft.outcome !== "answered") {
    const content = maskPii(stripMarkers(draft.answer)) || NOT_FOUND_FALLBACK;
    return {
      outcome: draft.outcome,
      content,
      citations: [],
      metadata: { outcome: draft.outcome },
    };
  }

  const checked = checkCitations(draft.answer, draft.citations, ctx.sources);
  if (checked.citations.length === 0) {
    log().info(
      { conversationId: ctx.conversationId, dropped: checked.dropped },
      "answer had no verifiable citations",
    );
    return {
      outcome: "unverified",
      content: UNVERIFIED_MESSAGE,
      citations: [],
      metadata: { outcome: "unverified", droppedCitations: checked.dropped },
    };
  }

  // Cited passages that looked like embedded instructions. The UI tells the
  // user they were treated as content.
  const suspiciousSources = checked.cited.filter((c) => c.source.suspicious).length;
  const base = suspiciousSources > 0 ? { suspiciousSources } : {};

  ctx.emit({ stage: "verifying" });
  const judgement = await judgeGroundedness(checked.content, checked.cited);
  if (judgement && judgement.verdict !== "supported") {
    log().info(
      {
        conversationId: ctx.conversationId,
        verdict: judgement.verdict,
        unsupportedClaims: judgement.unsupportedClaims.length,
      },
      "answer failed groundedness check",
    );
    return {
      outcome: "unverified",
      content: UNVERIFIED_MESSAGE,
      citations: checked.citations,
      metadata: { outcome: "unverified", droppedCitations: checked.dropped, ...base },
    };
  }

  return {
    outcome: "answered",
    content: maskPii(checked.content),
    citations: checked.citations,
    metadata: {
      outcome: "answered",
      ...(checked.dropped > 0 && { droppedCitations: checked.dropped }),
      ...base,
    },
  };
}

/** LangChain `afterAgent` hook that runs verifyDraft on the agent's structured response. */
export function createOutputGuardMiddleware(ctx: AnswerRunContext) {
  return createMiddleware({
    name: "OutputGuardrail",
    afterAgent: async (state) => {
      // The input guardrail already answered (or blocked) this run.
      if (ctx.guardResult) return;
      const draft = (state as { structuredResponse?: AnswerDraft }).structuredResponse;
      if (!draft) {
        log().warn({ conversationId: ctx.conversationId }, "agent finished without a structured answer");
        return;
      }
      ctx.verifiedResult = await verifyDraft(draft, ctx);
    },
  });
}
