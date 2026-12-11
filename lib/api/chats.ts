import { apiFetch } from "./client";

export type Citation = {
  documentId: string;
  versionId: string;
  documentTitle: string;
  page: number | null;
  excerpt: string;
};

export type Chat = {
  id: string;
  title: string;
  /** Documents this chat answers from. Null means all documents. */
  documentIds: string[] | null;
  createdAt: string;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  createdAt: string;
};

export const CHATS_KEY = "/api/chats";
export const chatKey = (chatId: string) => `/api/chats/${chatId}`;

export async function listChats(): Promise<Chat[]> {
  const { chats } = await apiFetch<{ chats: Chat[] }>(CHATS_KEY);
  return chats;
}

export async function createChat(
  options: { title?: string; documentIds?: string[] } = {},
): Promise<Chat> {
  const { chat } = await apiFetch<{ chat: Chat }>(CHATS_KEY, {
    method: "POST",
    json: options,
  });
  return chat;
}

export async function getChat(
  chatId: string,
): Promise<{ chat: Chat; messages: ChatMessage[] }> {
  return apiFetch(chatKey(chatId));
}

/** Rename and/or change the documents a chat uses (null = all documents). */
export async function updateChat(
  chatId: string,
  patch: { title?: string; documentIds?: string[] | null },
): Promise<Chat> {
  const { chat } = await apiFetch<{ chat: Chat }>(chatKey(chatId), {
    method: "PATCH",
    json: patch,
  });
  return chat;
}

export async function sendChatMessage(
  chatId: string,
  content: string,
): Promise<{ message: ChatMessage; chat: Chat }> {
  return apiFetch(`${chatKey(chatId)}/messages`, {
    method: "POST",
    json: { content },
  });
}

export async function deleteChat(chatId: string): Promise<void> {
  await apiFetch<void>(chatKey(chatId), { method: "DELETE" });
}
