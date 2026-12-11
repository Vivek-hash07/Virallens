"use client";

import { Files } from "lucide-react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import {
  CHATS_KEY,
  streamChatMessage,
  updateChat,
  type AnswerStage,
  type Chat,
  type ChatMessage as Message,
} from "@/lib/api/chats";
import { ACCEPTED_EXTENSIONS } from "@/lib/api/documents";
import { useChat } from "@/lib/hooks/use-chats";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useUploadQueue } from "@/lib/hooks/use-upload-queue";
import { clientLogger } from "@/lib/logger";
import { UploadQueue } from "../documents/upload-queue";
import { Alert } from "../ui/alert";
import { Spinner } from "../ui/spinner";
import { ChatComposer } from "./chat-composer";
import { ChatDocumentsPanel } from "./chat-documents-panel";
import { ChatEmptyState } from "./chat-empty-state";
import { ChatMessage } from "./chat-message";
import { AnswerProgress } from "./answer-progress";

/** Remounts the screen per chat, so drafts and scroll state don't carry over. */
export function ChatRoute() {
  const { chatId } = useParams<{ chatId: string }>();
  return <ChatScreen key={chatId} chatId={chatId} />;
}

function ChatScreen({ chatId }: { chatId: string }) {
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();
  const { chat, messages, isLoading, error, refresh } = useChat(chatId);
  const { documents } = useDocuments();

  const router = useRouter();
  const [draft, setDraft] = useState("");
  // A suggested question picked elsewhere (?q=…) is sent as soon as the chat
  // loads. The ref guards against a second send (React Strict Mode runs
  // effects twice in development).
  const initialQuestion = useRef(searchParams.get("q")?.trim() || null);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<{ stage: AnswerStage | null; query?: string }>({
    stage: null,
  });
  const [actionError, setActionError] = useState<string | null>(null);
  // null: default (open on large screens, closed on small ones).
  const [panelOpen, setPanelOpen] = useState<boolean | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const scope = chat?.documentIds ?? null;
  // Read by the upload callback, which outlives a single render.
  const scopeRef = useRef(scope);
  useEffect(() => {
    scopeRef.current = scope;
  });

  const uploads = useUploadQueue({
    // Something uploaded from inside a chat is meant for that chat. If the
    // chat is limited to some documents, add the new one to them.
    onUploaded: (document) => {
      const current = scopeRef.current;
      if (current && !current.includes(document.id)) {
        void changeScope([...current, document.id]);
      }
    },
  });

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, progress.stage]);

  // Send the question picked elsewhere once the chat has loaded, then drop
  // ?q= from the URL so a refresh doesn't ask it again.
  useEffect(() => {
    const question = initialQuestion.current;
    if (!question || !chat) return;
    initialQuestion.current = null;
    router.replace(`/chats/${chatId}`, { scroll: false });
    void send(question);
  });

  async function changeScope(next: string[] | null) {
    setActionError(null);
    await refresh(
      (data) => data && { ...data, chat: { ...data.chat, documentIds: next } },
      { revalidate: false },
    );
    try {
      await updateChat(chatId, { documentIds: next });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Couldn't update documents.");
    } finally {
      void refresh();
    }
  }

  type ChatData = { chat: Chat; messages: Message[] };

  // Sends a suggested question directly, unless an answer is already in progress.
  function ask(question: string) {
    if (sending) return;
    if (window.matchMedia("(max-width: 1023px)").matches) setPanelOpen(false);
    void send(question);
  }

  async function send(content: string) {
    setSending(true);
    setActionError(null);
    setProgress({ stage: null });
    setDraft("");

    const optimisticId = `pending-${Date.now()}`;
    const optimistic: Message = {
      id: optimisticId,
      role: "user",
      content,
      citations: [],
      metadata: null,
      createdAt: new Date().toISOString(),
    };
    const update = (fn: (data: ChatData) => ChatData) =>
      refresh((data) => (data ? fn(data) : data), { revalidate: false });
    await update((data) => ({ ...data, messages: [...data.messages, optimistic] }));

    try {
      await streamChatMessage(chatId, content, {
        // The stored question (possibly PII-redacted) replaces the optimistic one.
        onUserMessage: (message) =>
          void update((data) => ({
            ...data,
            messages: data.messages.map((m) => (m.id === optimisticId ? message : m)),
          })),
        onStatus: (status) => setProgress(status),
        onTitle: (chat) => {
          void update((data) => ({ ...data, chat: { ...data.chat, title: chat.title } }));
          void mutate(CHATS_KEY);
        },
        onAssistantMessage: (message) =>
          void update((data) => ({ ...data, messages: [...data.messages, message] })),
      });
    } catch (err) {
      clientLogger.warn("send failed", { chatId });
      setActionError(err instanceof Error ? err.message : "Couldn't send.");
      // Restore the draft only if the question never reached the server.
      if (!(await refresh())?.messages.some((m) => m.content === content && m.role === "user")) {
        setDraft(content);
      }
    } finally {
      setSending(false);
      setProgress({ stage: null });
      void refresh();
      void mutate(CHATS_KEY);
    }
  }

  function togglePanel() {
    const isLarge = window.matchMedia("(min-width: 1024px)").matches;
    setPanelOpen((open) => !(open ?? isLarge));
  }

  if (isLoading) {
    return (
      <div className="grid h-full place-items-center text-zinc-400 dark:text-zinc-500">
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

  const inScope = documents.filter(
    (d) => d.current && (scope === null || scope.includes(d.id)),
  );
  const scopeLabel =
    scope === null
      ? "All documents"
      : `${scope.length} document${scope.length === 1 ? "" : "s"}`;

  const panelClass =
    panelOpen === null
      ? "hidden lg:flex"
      : panelOpen
        ? "fixed inset-y-0 right-0 z-30 flex shadow-2xl lg:static lg:shadow-none"
        : "hidden";

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-6 backdrop-blur">
          <h1 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {chat.title}
          </h1>
          <button
            type="button"
            onClick={togglePanel}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <Files className="size-4" /> Documents
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
            {messages.length === 0 ? (
              <ChatEmptyState
                documents={inScope}
                onPick={ask}
                onAttach={() => fileInput.current?.click()}
              />
            ) : (
              <div className="space-y-6">
                {messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))}
                {sending && <AnswerProgress stage={progress.stage} query={progress.query} />}
              </div>
            )}
            <div ref={bottom} />
          </div>
        </div>

        <div className="shrink-0 space-y-2 bg-gradient-to-t from-zinc-50 dark:from-zinc-950 via-zinc-50 dark:via-zinc-950 to-transparent px-4 pt-2 pb-4 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2">
            {actionError && <Alert>{actionError}</Alert>}
            <UploadQueue
              items={uploads.items}
              onDecide={uploads.decide}
              onDismiss={uploads.dismiss}
            />
            <ChatComposer
              value={draft}
              onChange={setDraft}
              onSubmit={(content) => void send(content)}
              onAttach={() => fileInput.current?.click()}
              scopeLabel={scopeLabel}
              onScopeClick={() => setPanelOpen(true)}
              sending={sending}
            />
          </div>
        </div>
      </div>

      <aside
        className={`w-80 shrink-0 flex-col border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 ${panelClass}`}
      >
        <ChatDocumentsPanel
          documents={documents}
          scope={scope}
          onScopeChange={(next) => void changeScope(next)}
          onAttach={() => fileInput.current?.click()}
          onAsk={ask}
          onClose={() => setPanelOpen(false)}
        />
      </aside>

      <input
        ref={fileInput}
        type="file"
        multiple
        accept={ACCEPTED_EXTENSIONS.join(",")}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) uploads.addFiles(files, documents);
          e.target.value = "";
        }}
      />
    </div>
  );
}
