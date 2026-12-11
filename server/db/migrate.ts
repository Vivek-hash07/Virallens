import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getLogger } from "../lib/logger";
import { db } from "./client";

const MIGRATIONS_FOLDER = path.join(process.cwd(), "server/db/migrations");

/**
 * Applies pending SQL migrations from server/db/migrations. It's safe to run
 * on every start: Drizzle records applied migrations in
 * drizzle.__drizzle_migrations and skips them.
 *
 * We use the runtime migrator instead of `drizzle-kit migrate`, because the
 * CLI hangs before connecting to Prisma Postgres.
 */
export async function runMigrations({ attempts = 4 } = {}): Promise<void> {
  const log = getLogger("db");
  const startedAt = Date.now();
  log.info("applying database migrations");

  for (let attempt = 1; ; attempt++) {
    try {
      await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
      break;
    } catch (err) {
      // A hosted database can be briefly unreachable (network blips, cold
      // starts). Retry with backoff before giving up on startup.
      if (attempt >= attempts) throw err;
      const delayMs = 2000 * attempt;
      log.warn(
        { err, attempt, retryInMs: delayMs },
        "database not reachable yet, retrying migrations",
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  log.info({ ms: Date.now() - startedAt }, "database migrations up to date");
}
