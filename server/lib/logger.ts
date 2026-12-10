import pino, { type Logger } from "pino";
import { env, isProduction } from "../config/env";
import { requestContext } from "./request-context";

/**
 * Error serializer that removes SQL parameters. Drizzle and pg errors embed
 * query params (emails, password hashes) in `params`, in the message and in
 * the stack. The SQL text itself stays, because it's useful and has no
 * user data.
 */
export function serializeError(err: unknown) {
  if (!err || typeof err !== "object") return err;
  // pino-http may pass an error that was already serialized (a plain object).
  // Only run the standard serializer on real Error instances.
  const serialized: Record<string, unknown> =
    err instanceof Error
      ? (pino.stdSerializers.err(err) as unknown as Record<string, unknown>)
      : { ...(err as Record<string, unknown>) };

  const scrub = (text: unknown) =>
    typeof text === "string"
      ? text.replace(/^(\s*)params:.*$/gm, "$1params: [redacted]")
      : text;

  if ("params" in serialized) serialized.params = "[redacted]";
  serialized.message = scrub(serialized.message);
  serialized.stack = scrub(serialized.stack);
  return serialized;
}

/**
 * Application logger (pino).
 *
 * - Production: one JSON object per line on stdout, ready for any log shipper.
 * - Development: colourised, human-readable lines via pino-pretty.
 *
 * Secrets are redacted by key wherever they appear. Never log passwords,
 * tokens, cookies, raw emails, document text or prompts. Log IDs (userId,
 * documentId, requestId) instead.
 */
export const logger: Logger = pino({
  level: env.LOG_LEVEL ?? (isProduction ? "info" : "debug"),
  base: { service: "virallens" },
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: { err: serializeError },
  redact: {
    paths: [
      "password",
      "*.password",
      "passwordHash",
      "*.passwordHash",
      "token",
      "*.token",
      "codeVerifier",
      "*.codeVerifier",
      "req.headers.cookie",
      "req.headers.authorization",
      'res.headers["set-cookie"]',
    ],
    censor: "[redacted]",
  },
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "HH:MM:ss.l",
          // The access-log message already includes method, path, status
          // and duration, so dev output hides the duplicate fields. JSON
          // output in production keeps them.
          ignore: "pid,hostname,service,module,res,responseTime",
          messageFormat: "{if module}[{module}] {end}{msg}",
        },
      },
});

/**
 * Returns a logger tagged with `module`. Inside an API request it derives from
 * that request's logger, so lines automatically carry requestId and userId.
 * Call it where you log (`getLogger("auth").info(...)`), not once at module
 * load, so it can pick up the current request.
 */
export function getLogger(module: string): Logger {
  const base = requestContext.getStore()?.log ?? logger;
  return base.child({ module });
}
