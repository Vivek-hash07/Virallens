import { getLogger } from "../lib/logger";
import { pool } from "./client";
import { runMigrations } from "./migrate";

/** `npm run db:migrate` */
runMigrations()
  .then(() => pool.end())
  .catch(async (err) => {
    getLogger("db").fatal({ err }, "migration failed");
    await pool.end().catch(() => {});
    process.exit(1);
  });
