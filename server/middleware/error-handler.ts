import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/http-error";
import { ValidationError } from "../lib/validate";

const PG_UNIQUE_VIOLATION = "23505";

function isPgError(err: unknown): err is { code: string; constraint?: string } {
  return typeof err === "object" && err !== null && "code" in err;
}

/** 404 for any /api path no router handled. */
export function apiNotFound(_req: Request, res: Response) {
  res
    .status(404)
    .json({ error: { message: "Not found.", code: "not_found" } });
}

/**
 * Turns errors into JSON. Only HttpError messages reach the client. Anything
 * else is logged with its stack and returned as a generic 500 carrying the
 * request ID, so internals never leak but the failure can still be traced.
 *
 * The request logger already writes one warn line per 4xx response. Here we
 * attach the error code to that line, and log the full error for 5xx.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // Express identifies error handlers by their four parameters.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
) {
  if (err instanceof ValidationError) {
    req.log.setBindings({
      errorCode: err.code,
      fields: Object.keys(err.fieldErrors),
    });
    return res.status(err.status).json({
      error: {
        message: err.message,
        code: err.code,
        fieldErrors: err.fieldErrors,
      },
    });
  }

  if (err instanceof HttpError) {
    req.log.setBindings({ errorCode: err.code });
    return res
      .status(err.status)
      .json({ error: { message: err.message, code: err.code } });
  }

  // Two concurrent requests raced on a unique column (e.g. sign-up email).
  if (isPgError(err) && err.code === PG_UNIQUE_VIOLATION) {
    req.log.warn({ constraint: err.constraint }, "unique constraint violation");
    return res.status(409).json({
      error: { message: "This record already exists.", code: "conflict" },
    });
  }

  // Malformed JSON body from express.json().
  if (err instanceof SyntaxError && "body" in err) {
    req.log.setBindings({ errorCode: "bad_json" });
    return res.status(400).json({
      error: { message: "Malformed JSON body.", code: "bad_json" },
    });
  }

  req.log.error({ err }, "unhandled error");
  res.status(500).json({
    error: {
      message: "Something went wrong. Please try again.",
      code: "internal",
      requestId: req.id,
    },
  });
}
