import type {
  Conversation,
  Message,
  MessageCitation,
  MessageRole,
} from "../../db/schema";

export type PublicConversation = {
  id: string;
  title: string;
  /** Documents this chat answers from. Null means all documents. */
  documentIds: string[] | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicMessage = {
  id: string;
  role: MessageRole;
  content: string;
  citations: MessageCitation[];
  createdAt: string;
};

export function toPublicConversation(c: Conversation): PublicConversation {
  return {
    id: c.id,
    title: c.title,
    documentIds: c.documentIds ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function toPublicMessage(m: Message): PublicMessage {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    citations: m.citations ?? [],
    createdAt: m.createdAt.toISOString(),
  };
}
