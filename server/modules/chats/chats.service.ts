import { badRequest, notFound } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import { findOwnedDocumentIds } from "../documents/documents.repository";
import { appendMessage, clearMemory } from "./chat-memory.service";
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

/**
 * Stores a user message. On the first message of a chat that still has its
 * placeholder title, also names the chat from it.
 *
 * Answer generation (retrieval + LangGraph) plugs in here next.
 */
export async function sendMessage(
  userId: string,
  conversationId: string,
  content: string,
): Promise<{ message: PublicMessage; chat: PublicConversation }> {
  const conversation = await repo.findConversation(userId, conversationId);
  if (!conversation) throw notFound("Chat not found.");

  const message = await appendMessage({
    userId,
    conversationId,
    role: "user",
    content,
  });
  log().info({ conversationId, chars: content.length }, "user message stored");

  let chat = toPublicConversation(conversation);
  if (conversation.titleSource === "default") {
    const title = await generateChatTitle(content);
    const titled = await repo.setAutoTitle(userId, conversationId, title);
    if (titled) {
      chat = toPublicConversation(titled);
      log().info({ conversationId }, "chat titled automatically");
    }
  }

  return { message, chat: await withLiveScope(userId, chat) };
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
