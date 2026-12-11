import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../../db/client";
import {
  conversations,
  messages,
  type Conversation,
  type Message,
  type MessageCitation,
  type MessageRole,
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
  title?: string,
): Promise<Conversation> {
  const [row] = await db
    .insert(conversations)
    .values({ userId, ...(title && { title }) })
    .returning();
  return row;
}

export async function renameConversation(
  userId: string,
  conversationId: string,
  title: string,
): Promise<Conversation | undefined> {
  const [row] = await db
    .update(conversations)
    .set({ title })
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
      ),
    )
    .returning();
  return row;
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
