import { badRequest, notFound } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import { findOwnedDocumentIds } from "../documents/documents.repository";
import type { AnswerProgress } from "../answering/answering.types";
import { answerQuestion } from "../answering/answering.service";
import { scrubUserInput } from "../guardrails/pii.rules";
import { appendMessage, clearMemory, getRecentMessages } from "./chat-memory.service";
import { generateChatTitle } from "./chat-title.service";
import * as repo from "./chats.repository";
import {
  toPublicConversation,
  toPublicMessage,
  type PublicConversation,
  type PublicMessage,
} from "./chats.types";

const log = () => getLogger("chats");

/**
 * Normalizes a requested document scope: null or empty means "all
 * documents". Every id must be one of the user's own documents. This check
 * is what stops a chat from being pointed at someone else's document.
 */
async function resolveScope(
  userId: string,
  documentIds: string[] | null | undefined,
): Promise<string[] | null> {
  if (!documentIds || documentIds.length === 0) return null;
  const unique = [...new Set(documentIds)];
  const owned = await findOwnedDocumentIds(userId, unique);
  if (owned.length !== unique.length) {
    throw badRequest("One or more of those documents doesn't exist.", "unknown_document");
  }
  return unique;
}

/** Drops ids of documents deleted since the scope was saved. */
async function withLiveScope(
  userId: string,
  chat: PublicConversation,
): Promise<PublicConversation> {
  if (!chat.documentIds) return chat;
  const owned = await findOwnedDocumentIds(userId, chat.documentIds);
  return { ...chat, documentIds: owned.length > 0 ? owned : null };
}

export async function listChats(userId: string): Promise<PublicConversation[]> {
  const rows = await repo.listConversations(userId);
  return rows.map(toPublicConversation);
}

export async function createChat(
  userId: string,
  options: { title?: string; documentIds?: string[] } = {},
): Promise<PublicConversation> {
  const documentIds = await resolveScope(userId, options.documentIds);
  const conversation = await repo.createConversation(userId, {
    title: options.title,
    documentIds,
  });
  log().info(
    { conversationId: conversation.id, scopedDocuments: documentIds?.length ?? "all" },
    "chat created",
  );
  return toPublicConversation(conversation);
}

export async function getChat(
  userId: string,
  conversationId: string,
): Promise<{ chat: PublicConversation; messages: PublicMessage[] }> {
  const conversation = await repo.findConversation(userId, conversationId);
  if (!conversation) throw notFound("Chat not found.");
  const messages = await repo.listMessages(userId, conversationId);
  return {
    chat: await withLiveScope(userId, toPublicConversation(conversation)),
    messages: messages.map(toPublicMessage),
  };
}

export async function updateChat(
  userId: string,
  conversationId: string,
  update: { title?: string; documentIds?: string[] | null },
): Promise<PublicConversation> {
  const patch: Parameters<typeof repo.updateConversation>[2] = {};
  if (update.title !== undefined) {
    patch.title = update.title;
    patch.titleSource = "user";
  }
  if (update.documentIds !== undefined) {
    patch.documentIds = await resolveScope(userId, update.documentIds);
  }

  const conversation = await repo.updateConversation(userId, conversationId, patch);
  if (!conversation) throw notFound("Chat not found.");
  log().info(
    {
      conversationId,
      renamed: update.title !== undefined,
      scopedDocuments:
        update.documentIds === undefined
          ? undefined
          : (patch.documentIds?.length ?? "all"),
    },
    "chat updated",
  );
  return toPublicConversation(conversation);
}

/** Events streamed to the client while a question is answered (SSE). */
export type ChatStreamEvent =
  | { event: "user_message"; data: { message: PublicMessage } }
  | { event: "status"; data: AnswerProgress }
  | { event: "title"; data: { chat: PublicConversation } }
  | { event: "assistant_message"; data: { message: PublicMessage } };

/** Throws 404 unless the chat exists and belongs to the user. */
export async function assertChatOwner(userId: string, conversationId: string) {
  const conversation = await repo.findConversation(userId, conversationId);
  if (!conversation) throw notFound("Chat not found.");
  return conversation;
}

/**
 * Handles a question end to end, emitting progress as it goes:
 *  1. PII scrub: card numbers, national ids and secrets are redacted before
 *     the question is stored, cached in Redis or sent to any model.
 *  2. Store the question (Postgres, then Redis memory).
 *  3. Name the chat from its first question (runs in parallel).
 *  4. Answer through the guarded LangChain agent (answering module).
 *  5. Store the answer with its verified citations and guardrail metadata.
 */
export async function sendMessage(
  userId: string,
  conversationId: string,
  rawContent: string,
  emit: (event: ChatStreamEvent) => void,
): Promise<void> {
  const conversation = await assertChatOwner(userId, conversationId);

  const { text: content, redacted } = scrubUserInput(rawContent);
  if (redacted.length > 0) {
    log().info({ conversationId, piiTypes: redacted }, "PII redacted from question");
  }

  // Memory before this question, for follow-ups.
  const history = await getRecentMessages(userId, conversationId);

  const userMessage = await appendMessage({
    userId,
    conversationId,
    role: "user",
    content,
    metadata: redacted.length > 0 ? { piiRedacted: redacted } : null,
  });
  emit({ event: "user_message", data: { message: userMessage } });

  const titling =
    conversation.titleSource === "default"
      ? generateChatTitle(content)
          .then((title) => repo.setAutoTitle(userId, conversationId, title))
          .then(async (titled) => {
            if (!titled) return;
            log().info({ conversationId }, "chat titled automatically");
            emit({
              event: "title",
              data: { chat: await withLiveScope(userId, toPublicConversation(titled)) },
            });
          })
          .catch((err) => log().warn({ err, conversationId }, "chat titling failed"))
      : Promise.resolve();

  const scope = (await withLiveScope(userId, toPublicConversation(conversation))).documentIds;
  const answer = await answerQuestion({
    userId,
    conversationId,
    question: content,
    history,
    scope,
    onProgress: (progress) => emit({ event: "status", data: progress }),
  });

  const assistantMessage = await appendMessage({
    userId,
    conversationId,
    role: "assistant",
    content: answer.content,
    citations: answer.citations,
    metadata: answer.metadata,
  });

  await titling;
  // Don't name a chat after a request the guardrail refused.
  if (answer.outcome === "blocked") {
    const neutral = await repo.setAutoTitle(userId, conversationId, "Unsupported request");
    if (neutral) {
      emit({ event: "title", data: { chat: await withLiveScope(userId, toPublicConversation(neutral)) } });
    }
  }
  emit({ event: "assistant_message", data: { message: assistantMessage } });
}

export async function deleteChat(
  userId: string,
  conversationId: string,
): Promise<void> {
  const deleted = await repo.deleteConversation(userId, conversationId);
  if (!deleted) throw notFound("Chat not found.");
  // Messages cascade in Postgres. Drop the Redis copy too: deleted means gone.
  await clearMemory(conversationId);
  log().info({ conversationId }, "chat deleted");
}
