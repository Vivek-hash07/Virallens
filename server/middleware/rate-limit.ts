import { rateLimit } from "express-rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const LIMIT = 20;

/** Slows down credential stuffing and sign-up spam: 20 attempts / 15 min / IP. */
export const authRateLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: LIMIT,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler(req, res) {
    req.log.warn(
      { ip: req.ip, limit: LIMIT, windowMinutes: WINDOW_MS / 60_000 },
      "auth rate limit exceeded",
    );
    res.status(429).json({
      error: {
        message: "Too many attempts. Please wait a few minutes and try again.",
        code: "rate_limited",
      },
    });
  },
});

/**
 * Business rule: at most 20 questions per 5 minutes per user. Every question
 * runs several model calls, so this bounds cost and abuse. Keyed by user id,
 * so it must run after requireAuth.
 */
export const chatMessageRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user!.id}`,
  handler(req, res) {
    req.log.warn({ limit: 20, windowMinutes: 5 }, "chat message rate limit exceeded");
    res.status(429).json({
      error: {
        message: "You're asking questions very quickly. Please wait a minute and try again.",
        code: "rate_limited",
      },
    });
  },
});
