import type { Logger as DrizzleLogger } from "drizzle-orm/logger";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config/env";
import { getLogger } from "../lib/logger";
import * as schema from "./schema";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  // Fail fast on a dead network, instead of waiting on the OS TCP timeout.
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
  // A query whose response is lost (flaky link to a hosted DB) must not hang
  // a request forever: give up client-side after 20s.
  query_timeout: 20_000,
  // Server-side limits, so an abandoned session can't hold locks: kill slow
  // statements, and end sessions left idle inside a transaction.
  statement_timeout: 15_000,
  idle_in_transaction_session_timeout: 20_000,
});

// Without this listener, an idle client losing its connection (e.g. Neon
// suspending the compute) would crash the process.
pool.on("error", (err) => {
  getLogger("db").error({ err }, "idle Postgres client error");
});

/**
 * Logs every SQL statement at `trace` level (set LOG_LEVEL=trace to see
 * them). Parameters are left out on purpose: they contain emails and
 * password hashes.
 */
const queryLogger: DrizzleLogger = {
  logQuery(query, params) {
    const log = getLogger("db");
    if (log.isLevelEnabled("trace")) {
      log.trace({ paramCount: params.length }, query);
    }
  },
};

export const db = drizzle(pool, { schema, logger: queryLogger });

export type Database = typeof db;
