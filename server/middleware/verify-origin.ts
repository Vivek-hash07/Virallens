import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { forbidden } from "../lib/http-error";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const allowedOrigin = new URL(env.APP_URL).origin;

/**
 * CSRF defence for the cookie-authenticated API. A state-changing request
 * must come from our own origin. Browsers always send Origin on cross-site
 * POST/PUT/PATCH/DELETE, so a forged request from another site is rejected.
 * This works together with the SameSite=Lax session cookie.
 */
export function verifyOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (origin !== allowedOrigin) {
    req.log.warn(
      { origin: origin ?? null, expected: allowedOrigin },
      "blocked request with a foreign or missing Origin (possible CSRF, or APP_URL mismatch)",
    );
    throw forbidden("Cross-origin request blocked.");
  }
  next();
}
