"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useSWRConfig } from "swr";
import { CHATS_KEY, createChat } from "../api/chats";
import { clientLogger } from "../logger";

/**
 * Creates a chat and opens it. Pass a question to pre-fill the composer,
 * and documentIds to limit the chat to those documents (default: all).
 */
export function useStartChat() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [starting, setStarting] = useState(false);

  const startChat = useCallback(
    async (options: { question?: string; documentIds?: string[] } = {}) => {
      const { question, documentIds } = options;
      setStarting(true);
      try {
        const chat = await createChat({ documentIds });
        await mutate(CHATS_KEY);
        const query = question ? `?q=${encodeURIComponent(question)}` : "";
        router.push(`/chats/${chat.id}${query}`);
      } catch (err) {
        clientLogger.error("failed to start chat", { err });
      } finally {
        setStarting(false);
      }
    },
    [mutate, router],
  );

  return { startChat, starting };
}
