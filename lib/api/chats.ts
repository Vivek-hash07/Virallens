import { ApiError, apiFetch } from "./client";
import { openEventStream, readEventStream } from "./event-stream";

export type Citation = {
  /** The [n] marker used in the answer text. */
  ref: number;
  documentId: string;
  versionId: string;
  documentTitle: string;
  page: number | null;
  heading: string | null;
  /** Verified quote(s); several are joined with " … ". */
  excerpt: string;
  /** The passage around the quote, for checking it in context. */
  context?: string;
  fileName?: string;
};

export type AnswerOutcome =
  | "answered"
  | "not_found"
  | "unverified"
  | "clarify"
  | "blocked"
  | "small_talk"
  | "no_documents"
  | "source_deleted"
  | "error";

export type MessageMetadata = {
  outcome?: AnswerOutcome;
  guardrail?: "prompt_injection" | "harmful" | "out_of_scope" | "policy";
  piiRedacted?: string[];
  droppedCitations?: number;
  suspiciousSources?: number;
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
  metadata: MessageMetadata | null;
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

export type AnswerStage = "checking" | "searching" | "writing" | "verifying";

export type ChatStreamHandlers = {
  onUserMessage?: (message: ChatMessage) => void;
  onStatus?: (status: { stage: AnswerStage; query?: string }) => void;
  onTitle?: (chat: Chat) => void;
  onAssistantMessage?: (message: ChatMessage) => void;
};

/**
 * Sends a question and follows the answer as it's produced (Server-Sent
 * Events): user_message → status* → title? → assistant_message → done.
 */
export async function streamChatMessage(
  chatId: string,
  content: string,
  handlers: ChatStreamHandlers,
): Promise<void> {
  const response = await openEventStream(`${chatKey(chatId)}/messages`, { content });

  for await (const { event, data } of readEventStream(response)) {
    switch (event) {
      case "user_message":
        handlers.onUserMessage?.((data as { message: ChatMessage }).message);
        break;
      case "status":
        handlers.onStatus?.(data as { stage: AnswerStage; query?: string });
        break;
      case "title":
        handlers.onTitle?.((data as { chat: Chat }).chat);
        break;
      case "assistant_message":
        handlers.onAssistantMessage?.((data as { message: ChatMessage }).message);
        break;
      case "error": {
        const { message, requestId } = data as { message: string; requestId?: string };
        throw new ApiError(500, message, "stream_error", {}, requestId);
      }
    }
  }
}

export async function deleteChat(chatId: string): Promise<void> {
  await apiFetch<void>(chatKey(chatId), { method: "DELETE" });
}
