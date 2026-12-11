"use client";

import useSWR from "swr";
import { CHATS_KEY, chatKey, getChat, listChats, type Chat } from "../api/chats";

export function useChats() {
  const { data, error, isLoading, mutate } = useSWR<Chat[]>(CHATS_KEY, listChats);
  return {
    chats: data ?? [],
    isLoading,
    error: error as Error | undefined,
    refresh: mutate,
  };
}

export function useChat(chatId: string) {
  const { data, error, isLoading, mutate } = useSWR(chatKey(chatId), () =>
    getChat(chatId),
  );
  return {
    chat: data?.chat,
    messages: data?.messages ?? [],
    isLoading,
    error: error as Error | undefined,
    refresh: mutate,
  };
}
