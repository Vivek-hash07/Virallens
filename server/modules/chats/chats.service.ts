import { notFound } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import { clearMemory } from "./chat-memory.service";
import * as repo from "./chats.repository";
import {
  toPublicConversation,
  toPublicMessage,
  type PublicConversation,
  type PublicMessage,
} from "./chats.types";

const log = () => getLogger("chats");

export async function listChats(userId: string): Promise<PublicConversation[]> {
  const rows = await repo.listConversations(userId);
  return rows.map(toPublicConversation);
}

export async function createChat(
  userId: string,
  title?: string,
): Promise<PublicConversation> {
  const conversation = await repo.createConversation(userId, title);
  log().info({ conversationId: conversation.id }, "chat created");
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
    chat: toPublicConversation(conversation),
    messages: messages.map(toPublicMessage),
  };
}

export async function renameChat(
  userId: string,
  conversationId: string,
  title: string,
): Promise<PublicConversation> {
  const conversation = await repo.renameConversation(
    userId,
    conversationId,
    title,
  );
  if (!conversation) throw notFound("Chat not found.");
  log().info({ conversationId }, "chat renamed");
  return toPublicConversation(conversation);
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
