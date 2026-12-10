import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../lib/http-error";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "../modules/auth/session.cookie";
import { validateSession } from "../modules/auth/session.service";

/**
 * Rejects the request with 401 unless it carries a valid session. On success
 * sets req.user and req.sessionId. Every route that touches user data must
 * sit behind this middleware and scope its queries by req.user.id.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = readSessionCookie(req);
  if (!token) {
    req.log.debug("no session cookie");
    throw unauthorized();
  }

  const session = await validateSession(token);
  if (!session) {
    req.log.info("invalid or expired session, clearing cookie");
    clearSessionCookie(res);
    throw unauthorized("Your session has expired. Please sign in again.");
  }

  if (session.renewedExpiresAt) {
    setSessionCookie(res, token, session.renewedExpiresAt);
  }

  req.user = session.user;
  req.sessionId = session.sessionId;
  // Every later log line for this request, including the final access log,
  // carries the userId.
  req.log.setBindings({ userId: session.user.id });
  next();
}
