import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { conversations } from "./conversations";
import { users } from "./users";

export const messageRoleEnum = pgEnum("message_role", ["user", "assistant"]);

/** A source an assistant answer was grounded in. `ref` is the [n] marker. */
export type MessageCitation = {
  ref: number;
  documentId: string;
  versionId: string;
  documentTitle: string;
  page: number | null;
  heading: string | null;
  /** Verified quote(s) from the passage (PII-masked). */
  excerpt: string;
  /** The passage around the quote, so the user can check it in context (PII-masked). */
  context?: string;
  fileName?: string;
};

/**
 * answered        grounded answer with verified citations
 * not_found       the documents don't contain the answer
 * unverified      an answer was drafted, but its sources didn't hold up
 * clarify         the question was too ambiguous to answer
 * blocked         stopped by the input guardrail
 * small_talk      a greeting or chit-chat, answered without retrieval
 * no_documents    nothing in scope to search
 * source_deleted  a cited document was deleted, so the answer was removed
 * error           something failed while answering
 */
export type AnswerOutcome =
  | "answered"
  | "not_found"
  | "unverified"
  | "clarify"
  | "blocked"
  | "small_talk"
  | "no_documents"
  | "source_deleted"
  | "error";

export type MessageMetadata = {
  outcome?: AnswerOutcome;
  /** For "blocked": which guardrail fired. */
  guardrail?: "prompt_injection" | "harmful" | "out_of_scope" | "policy";
  /** PII types removed from a user message before it was stored or sent to the AI. */
  piiRedacted?: string[];
  /** Output checks: citations dropped because their quotes didn't match. */
  droppedCitations?: number;
  /** Retrieved passages that looked like embedded instructions. */
  suspiciousSources?: number;
};

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    citations: jsonb("citations").$type<MessageCitation[]>(),
    metadata: jsonb("metadata").$type<MessageMetadata>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("messages_conversation_created_idx").on(
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export type Message = typeof messages.$inferSelect;
export type MessageRole = (typeof messageRoleEnum.enumValues)[number];
