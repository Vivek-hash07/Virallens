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
export async function runMigrations(): Promise<void> {
  const log = getLogger("db");
  const startedAt = Date.now();
  log.info("applying database migrations");
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  log.info({ ms: Date.now() - startedAt }, "database migrations up to date");
}
