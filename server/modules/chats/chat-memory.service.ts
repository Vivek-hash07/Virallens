import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { env } from "../../config/env";
import type { MessageCitation, MessageMetadata, MessageRole } from "../../db/schema";
import { isRedisReady, redis } from "../../db/redis";
import { getLogger } from "../../lib/logger";
import { insertMessage, listMessages } from "./chats.repository";
import { toPublicMessage, type PublicMessage } from "./chats.types";

/**
 * Conversation memory: Redis in front of Postgres.
 *
 * - Write: insert into Postgres first (source of truth), then push to the
 *   Redis list `chat:{conversationId}:memory`, trimmed to the last
 *   CHAT_MEMORY_WINDOW messages, with a TTL.
 * - Read: Redis first. On a miss, or when Redis is down, read the window
 *   from Postgres and warm the cache.
 *
 * Callers must check conversation ownership before calling these (the
 * service layer does). Keys are per conversation, and conversation ids are
 * only reachable through ownership-checked routes.
 */

const MEMORY_TTL_SECONDS = 60 * 60 * 24; // 24h since the last activity
const key = (conversationId: string) => `chat:${conversationId}:memory`;
const log = () => getLogger("memory");

export async function getRecentMessages(
  userId: string,
  conversationId: string,
  limit = env.CHAT_MEMORY_WINDOW,
): Promise<PublicMessage[]> {
  if (isRedisReady()) {
    try {
      const cached = await redis.lRange(key(conversationId), -limit, -1);
      if (cached.length > 0) {
        log().debug(
          { conversationId, count: cached.length },
          "memory cache hit",
        );
        return cached.map((raw) => JSON.parse(raw) as PublicMessage);
      }
      log().debug({ conversationId }, "memory cache miss");
    } catch (err) {
      log().warn({ err, conversationId }, "Redis read failed, using Postgres");
    }
  }

  const rows = await listMessages(userId, conversationId, limit);
  const window = rows.map(toPublicMessage);
  await warmCache(conversationId, window);
  return window;
}

export async function appendMessage(input: {
  userId: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  citations?: MessageCitation[] | null;
  metadata?: MessageMetadata | null;
}): Promise<PublicMessage> {
  const message = toPublicMessage(await insertMessage(input));

  if (isRedisReady()) {
    try {
      const k = key(input.conversationId);
      // Only append while the list exists. An empty list means a cold cache,
      // and appending to it would produce a window with a gap. The next read
      // re-warms it from Postgres.
      const exists = await redis.exists(k);
      if (exists) {
        await redis
          .multi()
          .rPush(k, JSON.stringify(message))
          .lTrim(k, -env.CHAT_MEMORY_WINDOW, -1)
          .expire(k, MEMORY_TTL_SECONDS)
          .exec();
      }
    } catch (err) {
      log().warn(
        { err, conversationId: input.conversationId },
        "Redis write failed, memory will re-warm from Postgres",
      );
    }
  }

  return message;
}

export async function clearMemory(conversationId: string): Promise<void> {
  if (!isRedisReady()) return;
  try {
    await redis.del(key(conversationId));
  } catch (err) {
    log().warn({ err, conversationId }, "failed to clear memory cache");
  }
}

/** Memory as LangChain messages, ready to pass to a chat model or graph. */
export function toLangChainMessages(window: PublicMessage[]): BaseMessage[] {
  return window.map((m) =>
    m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content),
  );
}

async function warmCache(
  conversationId: string,
  window: PublicMessage[],
): Promise<void> {
  if (!isRedisReady() || window.length === 0) return;
  try {
    const k = key(conversationId);
    await redis
      .multi()
      .del(k)
      .rPush(
        k,
        window.map((m) => JSON.stringify(m)),
      )
      .expire(k, MEMORY_TTL_SECONDS)
      .exec();
    log().debug({ conversationId, count: window.length }, "memory cache warmed");
  } catch (err) {
    log().warn({ err, conversationId }, "failed to warm memory cache");
  }
}
