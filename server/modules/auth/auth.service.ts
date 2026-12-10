import { sha256 } from "../../lib/crypto";
import { conflict, unauthorized } from "../../lib/http-error";
import { getLogger } from "../../lib/logger";
import {
  createUser,
  findUserByEmail,
  findUserByGoogleId,
  updateUser,
} from "../users/user.repository";
import { toPublicUser, type PublicUser } from "../users/user.types";
import type { SignInInput, SignUpInput } from "./auth.schemas";
import type { GoogleProfile } from "./google.oauth";
import { getDummyHash, hashPassword, verifyPassword } from "./password";

const INVALID_CREDENTIALS = "Incorrect email or password.";

const log = () => getLogger("auth");

/**
 * A short, stable fingerprint of an email for logs. Repeated failures for one
 * address can be correlated without writing the address itself.
 */
const emailRef = (email: string) => sha256(email).slice(0, 12);

export async function signUp(input: SignUpInput): Promise<PublicUser> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    log().info(
      { emailRef: emailRef(input.email), hasPassword: !!existing.passwordHash },
      "sign-up rejected: email already registered",
    );
    throw conflict(
      existing.passwordHash
        ? "An account with this email already exists. Sign in instead."
        : "This email is linked to a Google account. Continue with Google instead.",
      "email_taken",
    );
  }

  const user = await createUser({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
  });
  log().info({ userId: user.id }, "user signed up with email/password");
  return toPublicUser(user);
}

export async function signIn(input: SignInInput): Promise<PublicUser> {
  const user = await findUserByEmail(input.email);

  if (!user || !user.passwordHash) {
    // Spend the same time as a real check so unknown emails can't be detected.
    await verifyPassword(input.password, await getDummyHash());
    log().info(
      {
        emailRef: emailRef(input.email),
        reason: user ? "google_only_account" : "unknown_email",
      },
      "sign-in failed",
    );
    throw unauthorized(INVALID_CREDENTIALS);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    log().info({ userId: user.id, reason: "wrong_password" }, "sign-in failed");
    throw unauthorized(INVALID_CREDENTIALS);
  }

  log().info({ userId: user.id }, "user signed in with email/password");
  return toPublicUser(user);
}

/**
 * Signs in with a verified Google profile. Matches by Google ID first, then
 * by email. Google verifies the email, so linking it to an existing
 * password account with the same email is safe.
 */
export async function signInWithGoogle(
  profile: GoogleProfile,
): Promise<PublicUser> {
  const byGoogleId = await findUserByGoogleId(profile.googleId);
  if (byGoogleId) {
    log().info({ userId: byGoogleId.id }, "user signed in with Google");
    return toPublicUser(byGoogleId);
  }

  const byEmail = await findUserByEmail(profile.email);
  if (byEmail) {
    const linked = await updateUser(byEmail.id, {
      googleId: profile.googleId,
      avatarUrl: byEmail.avatarUrl ?? profile.avatarUrl,
    });
    log().info(
      { userId: linked.id },
      "linked Google account to existing user and signed in",
    );
    return toPublicUser(linked);
  }

  const created = await createUser({
    email: profile.email,
    name: profile.name,
    googleId: profile.googleId,
    avatarUrl: profile.avatarUrl,
  });
  log().info({ userId: created.id }, "user signed up with Google");
  return toPublicUser(created);
}
