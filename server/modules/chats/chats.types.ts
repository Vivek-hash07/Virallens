import type {
  Conversation,
  Message,
  MessageCitation,
  MessageRole,
} from "../../db/schema";

export type PublicConversation = {
  id: string;
  title: string;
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
