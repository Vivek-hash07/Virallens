/**
 * Returns `next` only if it is a same-site path, which prevents open
 * redirects such as ?next=//evil.com or ?next=https://evil.com.
 */
export function safeRedirectPath(next: string | null, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.startsWith("/\\")) return fallback;
  return next;
}
