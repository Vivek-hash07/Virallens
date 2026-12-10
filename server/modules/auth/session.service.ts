import { and, eq, gt, lt } from "drizzle-orm";
import { env } from "../../config/env";
import { db } from "../../db/client";
import { sessions, users } from "../../db/schema";
import { randomToken, sha256 } from "../../lib/crypto";
import { getLogger } from "../../lib/logger";
import { toPublicUser, type PublicUser } from "../users/user.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const sessionTtlMs = () => env.SESSION_TTL_DAYS * DAY_MS;

const log = () => getLogger("session");

export type CreatedSession = { token: string; expiresAt: Date };

/**
 * Creates a session and returns the raw token for the cookie. Only the
 * token's hash is stored.
 */
export async function createSession(
  userId: string,
  userAgent?: string,
): Promise<CreatedSession> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + sessionTtlMs());
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt,
    userAgent: userAgent?.slice(0, 500),
  });
  log().debug({ userId, expiresAt }, "session created");
  return { token, expiresAt };
}

export type ValidatedSession = {
  sessionId: string;
  user: PublicUser;
  /** Set when the session was extended and the cookie must be re-issued. */
  renewedExpiresAt?: Date;
};

/**
 * Looks up a session by its raw token. Expired sessions are rejected and
 * deleted. Sessions past half their lifetime are extended (sliding expiry).
 */
export async function validateSession(
  token: string,
): Promise<ValidatedSession | null> {
  const sessionId = sha256(token);
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!row) {
    log().debug("session not found (signed out, or token invalid)");
    return null;
  }

  const now = Date.now();
  if (row.session.expiresAt.getTime() <= now) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    log().info({ userId: row.user.id }, "session expired and deleted");
    return null;
  }

  const result: ValidatedSession = { sessionId, user: toPublicUser(row.user) };

  if (row.session.expiresAt.getTime() - now < sessionTtlMs() / 2) {
    const renewedExpiresAt = new Date(now + sessionTtlMs());
    await db
      .update(sessions)
      .set({ expiresAt: renewedExpiresAt })
      .where(
        and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date(now))),
      );
    result.renewedExpiresAt = renewedExpiresAt;
    log().debug(
      { userId: row.user.id, expiresAt: renewedExpiresAt },
      "session renewed (sliding expiry)",
    );
  }

  return result;
}

export async function deleteSession(sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function deleteSessionByToken(token: string): Promise<void> {
  await deleteSession(sha256(token));
}

export async function deleteExpiredSessions(): Promise<number> {
  const deleted = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, new Date()))
    .returning({ id: sessions.id });
  log().info({ count: deleted.length }, "deleted expired sessions");
  return deleted.length;
}
