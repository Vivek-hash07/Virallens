import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "../../db/client";
import {
  conversations,
  messages,
  type Conversation,
  type Message,
  type MessageCitation,
  type MessageMetadata,
  type MessageRole,
  type TitleSource,
} from "../../db/schema";

// Every function takes userId and filters on it: one user can never read or
// change another user's conversations, even with a guessed id.

export async function listConversations(
  userId: string,
  limit = 100,
): Promise<Conversation[]> {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt))
    .limit(limit);
}

export async function findConversation(
  userId: string,
  conversationId: string,
): Promise<Conversation | undefined> {
  const [row] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
      ),
    )
    .limit(1);
  return row;
}

export async function createConversation(
  userId: string,
  options: { title?: string; documentIds?: string[] | null } = {},
): Promise<Conversation> {
  const [row] = await db
    .insert(conversations)
    .values({
      userId,
      ...(options.title && { title: options.title, titleSource: "user" as const }),
      documentIds: options.documentIds ?? null,
    })
    .returning();
  return row;
}

export async function updateConversation(
  userId: string,
  conversationId: string,
  patch: {
    title?: string;
    titleSource?: TitleSource;
    documentIds?: string[] | null;
  },
): Promise<Conversation | undefined> {
  const [row] = await db
    .update(conversations)
    .set(patch)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
      ),
    )
    .returning();
  return row;
}

/**
 * Sets a generated title, unless the user has renamed the chat in the
 * meantime (that check is part of the UPDATE, so it can't race).
 */
export async function setAutoTitle(
  userId: string,
  conversationId: string,
  title: string,
): Promise<Conversation | undefined> {
  const [row] = await db
    .update(conversations)
    .set({ title, titleSource: "auto" })
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
        ne(conversations.titleSource, "user"),
      ),
    )
    .returning();
  return row;
}

export const SOURCE_DELETED_CONTENT =
  "This answer was removed because a document it cited has been deleted.";

/**
 * "Delete means gone": an answer citing a deleted document carries text
 * derived from it (content and quoted excerpts), so it is replaced. Returns
 * the affected conversation ids, so their memory caches can be cleared.
 */
export async function scrubAnswersCitingDocument(
  userId: string,
  documentId: string,
): Promise<string[]> {
  const rows = await db
    .update(messages)
    .set({
      content: SOURCE_DELETED_CONTENT,
      citations: [],
      metadata: { outcome: "source_deleted" },
    })
    .where(
      and(
        eq(messages.userId, userId),
        eq(messages.role, "assistant"),
        sql`${messages.citations} @> ${JSON.stringify([{ documentId }])}::jsonb`,
      ),
    )
    .returning({ conversationId: messages.conversationId });
  return [...new Set(rows.map((r) => r.conversationId))];
}

export async function deleteConversation(
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
      ),
    )
    .returning({ id: conversations.id });
  return deleted.length > 0;
}

/** Oldest first. Pass `limit` to fetch only the most recent N (still oldest first). */
export async function listMessages(
  userId: string,
  conversationId: string,
  limit?: number,
): Promise<Message[]> {
  const where = and(
    eq(messages.conversationId, conversationId),
    eq(messages.userId, userId),
  );

  if (limit === undefined) {
    return db
      .select()
      .from(messages)
      .where(where)
      .orderBy(asc(messages.createdAt));
  }

  const recent = await db
    .select()
    .from(messages)
    .where(where)
    .orderBy(desc(messages.createdAt))
    .limit(limit);
  return recent.reverse();
}

export async function insertMessage(data: {
  userId: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  citations?: MessageCitation[] | null;
  metadata?: MessageMetadata | null;
}): Promise<Message> {
  return db.transaction(async (tx) => {
    const [message] = await tx.insert(messages).values(data).returning();
    await tx
      .update(conversations)
      .set({ updatedAt: message.createdAt })
      .where(
        and(
          eq(conversations.id, data.conversationId),
          eq(conversations.userId, data.userId),
        ),
      );
    return message;
  });
}
