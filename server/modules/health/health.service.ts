import { sql } from "drizzle-orm";
import { pingChroma } from "../../ai/vector-store";
import { db } from "../../db/client";
import { pingRedis } from "../../db/redis";
import { getLogger } from "../../lib/logger";

export type HealthStatus = {
  ok: boolean;
  database: boolean;
  vectorStore: boolean;
  /** Optional: chat memory falls back to Postgres without it. */
  cache: boolean;
};

export async function pingDatabase(): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch (err) {
    getLogger("health").warn({ err }, "database is unreachable");
    return false;
  }
}

export async function checkHealth(): Promise<HealthStatus> {
  const [database, vectorStore, cache] = await Promise.all([
    pingDatabase(),
    pingChroma(),
    pingRedis(),
  ]);
  return { ok: database && vectorStore, database, vectorStore, cache };
}
