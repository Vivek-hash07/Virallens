import { AsyncLocalStorage } from "node:async_hooks";
import type { NextFunction, Request, Response } from "express";
import type { Logger } from "pino";

type RequestContext = { log: Logger };

/**
 * Carries per-request state (currently the request-bound logger) through
 * async calls. Services can then log with the request ID and userId without
 * taking `req` as a parameter.
 */
export const requestContext = new AsyncLocalStorage<RequestContext>();

/** Must run after the request logger, which creates req.log. */
export function bindRequestContext(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  requestContext.run({ log: req.log }, next);
}
