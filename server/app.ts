import cookieParser from "cookie-parser";
import express, { type Express, type RequestHandler } from "express";
import { isProduction } from "./config/env";
import { apiNotFound, errorHandler } from "./middleware/error-handler";
import { requestLogger } from "./middleware/request-logger";
import { bindRequestContext } from "./lib/request-context";
import { verifyOrigin } from "./middleware/verify-origin";
import { authRouter } from "./modules/auth/auth.routes";
import { chatsRouter } from "./modules/chats/chats.routes";
import { documentsRouter } from "./modules/documents/documents.routes";
import { healthRouter } from "./modules/health/health.routes";

/**
 * Builds the Express app. Express owns everything under /api. Every other
 * request goes to `nextHandler`, which renders the Next.js frontend.
 */
export function createApp(nextHandler: RequestHandler): Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind a reverse proxy in production: trust the first hop so rate
  // limiting and secure cookies see the real client IP and protocol.
  if (isProduction) app.set("trust proxy", 1);

  const api = express.Router();
  // First, so every API request (even rejected ones) is logged with an ID.
  api.use(requestLogger);
  api.use(bindRequestContext);
  api.use(express.json({ limit: "1mb" }));
  api.use(cookieParser());
  api.use(verifyOrigin);

  api.use("/health", healthRouter);
  api.use("/auth", authRouter);
  api.use("/documents", documentsRouter);
  api.use("/chats", chatsRouter);

  api.use(apiNotFound);
  api.use(errorHandler);

  app.use("/api", api);

  // Everything else (pages, assets, HMR) is served by Next.js.
  app.use(nextHandler);

  return app;
}
