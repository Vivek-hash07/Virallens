import { NextResponse, type NextRequest } from "next/server";
import { AUTH_PAGES, SESSION_COOKIE } from "./lib/auth/constants";

/**
 * Optimistic routing only: checks that a session cookie exists, not that it
 * is valid. The Express API validates the session on every request. A stale
 * cookie is cleared by the API's 401 response, so this cannot loop.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isAuthPage = AUTH_PAGES.some((page) => pathname === page);

  if (isAuthPage && hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!isAuthPage && !hasSession) {
    const url = new URL("/sign-in", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Skip the API (Express handles it), Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
