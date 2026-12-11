import { HumanMessage } from "@langchain/core/messages";
import { getLogger } from "../../lib/logger";
import type { PublicMessage } from "../chats/chats.types";
import { listSearchableDocuments } from "../documents/documents.repository";
import { looksLikePromptInjection } from "../guardrails/injection.patterns";
import { verifyDraft } from "../guardrails/output-guard.middleware";
import { buildAnswerAgent } from "./answer-agent";
import { draftFromRetrievedPassages, isStructuredOutputError } from "./answer-fallback";
import { QUESTION_CLOSE, QUESTION_OPEN } from "./question-format";
import type { AnswerProgress, AnswerRunContext, FinalAnswer } from "./answering.types";

// Earlier turns passed to the agent, so follow-ups ("and Europe?") make sense.
const HISTORY_TURNS = 8;
const HISTORY_MESSAGE_CHARS = 1500;
const ANSWER_TIMEOUT_MS = 90_000;

const log = () => getLogger("answering");

const NO_DOCUMENTS: FinalAnswer = {
  outcome: "no_documents",
  content:
    "There's nothing to search yet. Upload a document, or wait for your uploads to finish processing. If this chat is limited to certain documents, check the selection in the Documents panel.",
  citations: [],
  metadata: { outcome: "no_documents" },
};

const BLOCKED_INJECTION: FinalAnswer = {
  outcome: "blocked",
  content:
    "I can't help with that. I only answer questions using the content of your documents, and I can't change how I work or share my instructions.",
  citations: [],
  metadata: { outcome: "blocked", guardrail: "prompt_injection" },
};

const ERROR_ANSWER: FinalAnswer = {
  outcome: "error",
  content: "Something went wrong while answering. Please try again.",
  citations: [],
  metadata: { outcome: "error" },
};

/**
 * The agent gets ONE user message: the user's earlier questions in a
 * labelled context block, then the current question in <question>.
 *
 * Only QUESTIONS are passed, never earlier answers. Questions are enough to
 * understand follow-ups ("and Europe?"). Earlier answers can contain facts
 * from documents that were since deleted or replaced by a newer version, and
 * the model would repeat them as if they were current.
 */
function buildQuestionMessage(question: string, history: PublicMessage[]): HumanMessage {
  const earlierQuestions = history
    .filter((m) => m.role === "user")
    .slice(-HISTORY_TURNS)
    .map((m) => `- ${m.content.slice(0, HISTORY_MESSAGE_CHARS)}`);

  const context = earlierQuestions.length
    ? `<earlier_questions>\n(Context only, already answered. Use it to understand follow-ups.)\n${earlierQuestions.join("\n")}\n</earlier_questions>\n\n`
    : "";
  return new HumanMessage(`${context}${QUESTION_OPEN}${question}${QUESTION_CLOSE}`);
}

/**
 * Answers one question from the user's documents. Never throws: failures
 * become an "error" answer, which is shown and stored like any other.
 */
export async function answerQuestion(params: {
  userId: string;
  conversationId: string;
  /** Already PII-scrubbed. */
  question: string;
  /** Earlier messages, oldest first, excluding this question. */
  history: PublicMessage[];
  /** The chat's document scope (null = all documents). */
  scope: string[] | null;
  onProgress: (progress: AnswerProgress) => void;
}): Promise<FinalAnswer> {
  const startedAt = Date.now();
  const documents = await listSearchableDocuments(params.userId, params.scope);

  const ctx: AnswerRunContext = {
    userId: params.userId,
    conversationId: params.conversationId,
    documents,
    allowedVersionIds: documents.map((d) => d.versionId),
    sources: new Map(),
    sourceIdByChunk: new Map(),
    searches: 0,
    emit: params.onProgress,
  };

  // Nothing to search: skip every model call. The pattern-based injection
  // check still applies, so an attack gets the same reply either way.
  if (documents.length === 0) {
    if (looksLikePromptInjection(params.question)) return BLOCKED_INJECTION;
    log().info({ conversationId: params.conversationId }, "no searchable documents");
    return NO_DOCUMENTS;
  }

  const questionMessage = buildQuestionMessage(params.question, params.history);
  // One deadline for the whole answer, fallback included.
  const signal = AbortSignal.timeout(ANSWER_TIMEOUT_MS);

  try {
    const agent = buildAnswerAgent(ctx);
    try {
      await agent.invoke(
        { messages: [questionMessage] },
        {
          runName: "answer_question",
          tags: ["answering"],
          metadata: { conversationId: params.conversationId, documents: documents.length },
          // Counts graph nodes, not model calls. Every step passes through
          // ~12 middleware nodes. The real cap on work is
          // modelCallLimitMiddleware (see answer-agent.ts).
          recursionLimit: 100,
          signal,
        },
      );
    } catch (err) {
      // The agent's final structured answer was rejected (invalid or
      // duplicated). Retry once without the agent, from the passages it
      // already retrieved. Any other error goes to the outer catch.
      if (!isStructuredOutputError(err)) throw err;
      log().warn(
        { err, conversationId: params.conversationId, sources: ctx.sources.size },
        "agent's structured answer was rejected, retrying without the agent",
      );
      const draft = await draftFromRetrievedPassages(ctx, questionMessage, signal);
      ctx.verifiedResult = await verifyDraft(draft, ctx);
    }

    const result = ctx.guardResult ?? ctx.verifiedResult ?? ERROR_ANSWER;

    log().info(
      {
        conversationId: params.conversationId,
        outcome: result.outcome,
        documents: documents.length,
        searches: ctx.searches,
        sources: ctx.sources.size,
        citations: result.citations.length,
        ms: Date.now() - startedAt,
      },
      "question answered",
    );
    return result;
  } catch (err) {
    log().error(
      { err, conversationId: params.conversationId, ms: Date.now() - startedAt },
      "answering failed",
    );
    return ERROR_ANSWER;
  }
}
