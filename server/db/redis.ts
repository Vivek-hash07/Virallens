import { createClient } from "redis";
import { env } from "../config/env";
import { getLogger } from "../lib/logger";

const log = () => getLogger("redis");

/** Host and port only: hosted Redis URLs carry the password. */
function redisTarget(): string {
  try {
    const url = new URL(env.REDIS_URL);
    return `${url.hostname}:${url.port || "6379"}`;
  } catch {
    return "(invalid REDIS_URL)";
  }
}

/**
 * Redis caches the recent message window of each conversation, so the chat
 * agent can read memory without a Postgres round trip. It's only a cache:
 * when Redis is down, callers fall back to Postgres and the app keeps
 * working (see chat-memory.service.ts).
 */
export const redis = createClient({
  url: env.REDIS_URL,
  socket: {
    connectTimeout: 3000,
    // Keep retrying in the background with capped backoff. Commands fail
    // fast while disconnected (disableOfflineQueue), so they never hang.
    reconnectStrategy: (retries) => Math.min(retries * 500, 5000),
  },
  disableOfflineQueue: true,
});

let lastErrorLoggedAt = 0;
redis.on("error", (err: Error) => {
  // While Redis is down, the client emits an error on every reconnect
  // attempt. Log at most once every 30s.
  if (Date.now() - lastErrorLoggedAt > 30_000) {
    lastErrorLoggedAt = Date.now();
    log().warn(
      { err, target: redisTarget() },
      "Redis unavailable, chat memory falls back to Postgres. Is `docker compose up -d redis` running?",
    );
  }
});
redis.on("ready", () => log().info("connected to Redis"));

export async function connectRedis(): Promise<void> {
  if (redis.isOpen) return;
  try {
    await redis.connect();
  } catch (err) {
    // The error listener has already logged it. Reconnects keep going in
    // the background.
    log().debug({ err }, "initial Redis connection failed");
  }
}

export function isRedisReady(): boolean {
  return redis.isReady;
}

export async function pingRedis(): Promise<boolean> {
  if (!redis.isReady) return false;
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}
