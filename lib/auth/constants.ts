/**
 * Shared between the Express server (sets the cookie) and proxy.ts (checks
 * that it is present). The server is still the only place that validates it.
 */
export const SESSION_COOKIE = "vl_session";

export const AUTH_PAGES = ["/sign-in", "/sign-up"] as const;
