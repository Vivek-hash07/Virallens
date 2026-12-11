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

export async function createChat(title?: string): Promise<Chat> {
  const { chat } = await apiFetch<{ chat: Chat }>(CHATS_KEY, {
    method: "POST",
    json: title ? { title } : {},
  });
  return chat;
}

export async function getChat(
  chatId: string,
): Promise<{ chat: Chat; messages: ChatMessage[] }> {
  return apiFetch(chatKey(chatId));
}

export async function renameChat(chatId: string, title: string): Promise<Chat> {
  const { chat } = await apiFetch<{ chat: Chat }>(chatKey(chatId), {
    method: "PATCH",
    json: { title },
  });
  return chat;
}

export async function deleteChat(chatId: string): Promise<void> {
  await apiFetch<void>(chatKey(chatId), { method: "DELETE" });
}
