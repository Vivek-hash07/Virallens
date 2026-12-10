import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { pinoHttp } from "pino-http";
import { logger, serializeError } from "../lib/logger";

const REQUEST_ID_HEADER = "x-request-id";
const REQUEST_ID_PATTERN = /^[\w-]{8,64}$/;

/**
 * Logs one line per API request (method, path, status, duration) and gives
 * each request a request ID.
 *
 * - The ID is taken from an incoming `X-Request-Id` (if well-formed) or
 *   generated, and echoed back in the response header, so a user-reported
 *   error can be matched to its log lines.
 * - Inside handlers, use `req.log`: it is a child logger already bound to the
 *   request ID (and to `userId` once requireAuth runs).
 * - 5xx responses log at error level, 4xx at warn, everything else at info.
 *   Health checks log at debug to keep the output quiet.
 */
export const requestLogger = pinoHttp({
  logger,

  genReqId(req: IncomingMessage, res: ServerResponse) {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const id =
      typeof incoming === "string" && REQUEST_ID_PATTERN.test(incoming)
        ? incoming
        : randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },

  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    if (req.url?.startsWith("/health")) return "debug";
    return "info";
  },

  customSuccessMessage(req, res, responseTime) {
    return `${req.method} ${req.originalUrl ?? req.url} ${res.statusCode} ${Math.round(responseTime)}ms`;
  },

  customErrorMessage(req, res) {
    return `${req.method} ${req.originalUrl ?? req.url} ${res.statusCode}`;
  },

  // For a 5xx, pino-http attaches a synthetic "failed with status code"
  // error. The error handler has already logged the real error with its
  // stack, so leave it off the access line.
  customErrorObject(_req, _res, _err, val: Record<string, unknown>) {
    const { err: _omit, ...rest } = val;
    void _omit;
    return rest;
  },

  // Bind only `requestId` to the request's logger, not the whole request
  // object. The access-log message already carries method, path and status,
  // and headers (with cookies) are never logged.
  quietReqLogger: true,
  quietResLogger: true,
  customAttributeKeys: { reqId: "requestId" },
  serializers: {
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    // pino-http replaces the logger's `err` serializer on request loggers,
    // so pass our scrubbing one (it removes SQL params) again here.
    err: serializeError,
  },
});

declare module "http" {
  interface IncomingMessage {
    /** Express-style original URL, present once Express has handled the request. */
    originalUrl?: string;
  }
}
