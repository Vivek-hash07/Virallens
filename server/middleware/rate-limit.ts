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
