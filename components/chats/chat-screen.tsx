"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useChat } from "@/lib/hooks/use-chats";
import { useDocuments } from "@/lib/hooks/use-documents";
import { Alert } from "../ui/alert";
import { Spinner } from "../ui/spinner";
import { ChatComposer } from "./chat-composer";
import { ChatEmptyState } from "./chat-empty-state";
import { ChatMessage } from "./chat-message";

// Answering (retrieval + LangGraph agent) is the next module to build. The
// chat UI, history and memory are wired up already.
const ANSWERING_AVAILABLE = false;

/** Remounts the screen per chat, so drafts and scroll state don't carry over. */
export function ChatRoute() {
  const { chatId } = useParams<{ chatId: string }>();
  return <ChatScreen key={chatId} chatId={chatId} />;
}

function ChatScreen({ chatId }: { chatId: string }) {
  const searchParams = useSearchParams();
  const { chat, messages, isLoading, error } = useChat(chatId);
  const { documents } = useDocuments();
  // Pre-filled from "Ask" buttons (?q=...).
  const [draft, setDraft] = useState(searchParams.get("q") ?? "");

  if (isLoading) {
    return (
      <div className="grid h-full place-items-center text-zinc-400">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (error || !chat) {
    return (
      <div className="mx-auto mt-24 max-w-md px-6">
        <Alert>{error?.message ?? "Chat not found."}</Alert>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center border-b border-zinc-200 bg-white/80 px-6 backdrop-blur">
        <h1 className="truncate text-sm font-semibold text-zinc-900">
          {chat.title}
        </h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          {messages.length === 0 ? (
            <ChatEmptyState documents={documents} onPick={setDraft} />
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent px-4 pt-2 pb-4 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <ChatComposer
            value={draft}
            onChange={setDraft}
            onSubmit={() => {}}
            disabled={!ANSWERING_AVAILABLE}
            notice={
              ANSWERING_AVAILABLE
                ? undefined
                : "Answering is the next step to build. Your documents are already indexed and searchable."
            }
          />
        </div>
      </div>
    </div>
  );
}
