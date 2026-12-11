"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useSWRConfig } from "swr";
import { CHATS_KEY, createChat } from "../api/chats";
import { clientLogger } from "../logger";

/**
 * Creates a chat and opens it. Pass a question to pre-fill the composer,
 * e.g. from a document's suggested questions.
 */
export function useStartChat() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [starting, setStarting] = useState(false);

  const startChat = useCallback(
    async (question?: string) => {
      setStarting(true);
      try {
        const chat = await createChat();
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
