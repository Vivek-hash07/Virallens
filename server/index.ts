import { createServer } from "node:http";
import next from "next";
import { configureTracing } from "./ai/tracing";
import { env, isGoogleAuthConfigured, isProduction } from "./config/env";
import { pool } from "./db/client";
import { runMigrations } from "./db/migrate";
import { connectRedis, redis } from "./db/redis";
import { resumeUnfinishedIngestions } from "./modules/ingestion/ingestion.queue";
import { getLogger, logger } from "./lib/logger";
import { checkHealth } from "./modules/health/health.service";
import { createApp } from "./app";

const log = getLogger("server");

// Last-resort handlers: log with full stack, then exit so the process
// manager restarts us in a clean state.
process.on("uncaughtException", (err) => {
  log.fatal({ err }, "uncaught exception");
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  log.fatal({ err: reason }, "unhandled promise rejection");
  process.exit(1);
});

async function main() {
  const tracing = configureTracing();

  log.info(
    { env: env.NODE_ENV, logLevel: logger.level },
    "starting server",
  );

  // Bring the schema up to date before serving anything (no-op when current).
  await runMigrations();
  // Don't await: Redis is optional and reconnects in the background.
  void connectRedis();

  const nextApp = next({ dev: !isProduction, port: env.PORT });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();
  log.debug("Next.js is ready");

  const app = createApp((req, res) => handle(req, res));
  const server = createServer(app);

  // Next.js dev mode needs WebSocket upgrades for hot reload.
  if (!isProduction) {
    const upgrade = nextApp.getUpgradeHandler();
    server.on("upgrade", (req, socket, head) => upgrade(req, socket, head));
  }

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      log.fatal(
        { port: env.PORT },
        `port ${env.PORT} is already in use. Stop the other process or set PORT (and APP_URL) in .env.`,
      );
    } else {
      log.fatal({ err }, "HTTP server error");
    }
    process.exit(1);
  });

  server.listen(env.PORT, () => {
    log.info(
      {
        url: env.APP_URL,
        chroma: env.CHROMA_URL,
        chatModel: env.OPENROUTER_CHAT_MODEL,
        embeddingModel: env.OPENROUTER_EMBEDDING_MODEL,
        langsmith: tracing ? `on (project ${env.LANGSMITH_PROJECT})` : "off",
        googleAuth: isGoogleAuthConfigured ? "on" : "off",
      },
      `ready on ${env.APP_URL}`,
    );
    if (!isGoogleAuthConfigured) {
      log.warn(
        "Google sign-in is off: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable it",
      );
    }
    void checkDependencies();
    // Pick up uploads interrupted by a restart.
    void resumeUnfinishedIngestions().catch((err) =>
      log.error({ err }, "failed to resume unfinished ingestions"),
    );
  });

  const shutdown = (signal: string) => {
    log.info({ signal }, "shutting down");
    server.close(() => {
      void Promise.allSettled([
        pool.end(),
        redis.isOpen ? redis.quit() : Promise.resolve(),
      ]).finally(() => {
        log.info("shutdown complete");
        process.exit(0);
      });
    });
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

/** Startup check, so a broken DATABASE_URL or a stopped Chroma shows up immediately. */
async function checkDependencies() {
  const { ok, database, vectorStore, cache } = await checkHealth();
  if (ok) {
    log.info({ redis: cache }, "dependencies OK (Postgres, Chroma)");
  } else {
    log.error(
      { database, vectorStore },
      "some dependencies are unreachable. The app will fail on requests that need them.",
    );
  }
}

main().catch((err) => {
  log.fatal({ err }, "failed to start server");
  process.exit(1);
});
