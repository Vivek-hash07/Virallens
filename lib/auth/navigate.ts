/**
 * Full page navigation for moments when the signed-in user changes (sign-in,
 * sign-up, sign-out, expired session).
 *
 * A soft `router.replace()` keeps all client state: SWR's cache (the previous
 * user's profile, chats and documents) and the router cache, which may hold a
 * redirect to /sign-in from before the session existed. Both caused stale or
 * stuck screens after creating an account, and showed one account's cached
 * data to the next. A full load starts clean, and `replace` keeps the auth
 * page out of the back history.
 */
export function navigateAfterAuthChange(path: string): void {
  window.location.replace(path);
}
