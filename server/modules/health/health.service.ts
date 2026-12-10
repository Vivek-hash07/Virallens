import { sql } from "drizzle-orm";
import { pingChroma } from "../../ai/vector-store";
import { db } from "../../db/client";
import { getLogger } from "../../lib/logger";

export type HealthStatus = { ok: boolean; database: boolean; vectorStore: boolean };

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
  const [database, vectorStore] = await Promise.all([
    pingDatabase(),
    pingChroma(),
  ]);
  return { ok: database && vectorStore, database, vectorStore };
}
