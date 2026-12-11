import type {
  AnswerOutcome,
  MessageCitation,
  MessageMetadata,
} from "../../db/schema";

/** A retrieved passage, registered under a run-local id like "S3". */
export type SourceRecord = {
  sourceId: string;
  documentId: string;
  versionId: string;
  documentTitle: string;
  fileName: string;
  page: number | null;
  heading: string | null;
  /** Exactly the (PII-masked) text the model was shown. */
  text: string;
  /** Contains text that looks like instructions (possible indirect injection). */
  suspicious: boolean;
};

export type SearchableDocument = {
  documentId: string;
  versionId: string;
  title: string;
};

export type AnswerStage = "checking" | "searching" | "writing" | "verifying";

export type AnswerProgress = { stage: AnswerStage; query?: string };

export type FinalAnswer = {
  outcome: AnswerOutcome;
  content: string;
  citations: MessageCitation[];
  metadata: MessageMetadata;
};

/**
 * Per-question state shared by the search tool and the guardrail middleware.
 * One is created per question and never shared between users.
 */
export type AnswerRunContext = {
  userId: string;
  conversationId: string;
  documents: SearchableDocument[];
  /** The only versions retrieval may return (current versions in scope). */
  allowedVersionIds: string[];
  sources: Map<string, SourceRecord>;
  sourceIdByChunk: Map<string, string>;
  searches: number;
  emit: (progress: AnswerProgress) => void;
  /** Set by the input guardrail when it answers or stops the run itself. */
  guardResult?: FinalAnswer;
  /** Set by the output guardrail once the draft answer has been verified. */
  verifiedResult?: FinalAnswer;
};
