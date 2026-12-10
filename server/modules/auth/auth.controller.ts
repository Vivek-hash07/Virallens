import type { CookieOptions, Request, Response } from "express";
import { isGoogleAuthConfigured, isProduction } from "../../config/env";
import { safeEqual } from "../../lib/crypto";
import { getLogger } from "../../lib/logger";
import { validate } from "../../lib/validate";
import { signInSchema, signUpSchema } from "./auth.schemas";
import * as authService from "./auth.service";
import {
  createGoogleAuthRequest,
  exchangeCodeForProfile,
} from "./google.oauth";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "./session.cookie";
import { createSession, deleteSessionByToken } from "./session.service";

const AFTER_SIGN_IN_PATH = "/";

const log = () => getLogger("auth");

async function startSession(req: Request, res: Response, userId: string) {
  const { token, expiresAt } = await createSession(
    userId,
    req.get("user-agent"),
  );
  setSessionCookie(res, token, expiresAt);
}

export async function signUp(req: Request, res: Response) {
  const input = validate(signUpSchema, req.body);
  const user = await authService.signUp(input);
  await startSession(req, res, user.id);
  res.status(201).json({ user });
}

export async function signIn(req: Request, res: Response) {
  const input = validate(signInSchema, req.body);
  const user = await authService.signIn(input);
  await startSession(req, res, user.id);
  res.json({ user });
}

export async function signOut(req: Request, res: Response) {
  const token = readSessionCookie(req);
  if (token) {
    await deleteSessionByToken(token);
    log().info("user signed out");
  } else {
    log().debug("sign-out called without a session cookie");
  }
  clearSessionCookie(res);
  res.status(204).end();
}

export function me(req: Request, res: Response) {
  res.json({ user: req.user });
}

// ---------------------------------------------------------------------------
// Google OAuth
// ---------------------------------------------------------------------------

const OAUTH_STATE_COOKIE = "vl_oauth_state";
const OAUTH_VERIFIER_COOKIE = "vl_oauth_verifier";

const oauthCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  // Lax lets the cookies come back on Google's top-level redirect.
  sameSite: "lax",
  path: "/api/auth/google",
  maxAge: 10 * 60 * 1000,
};

function redirectToSignIn(res: Response, error: string) {
  res.redirect(`/sign-in?error=${encodeURIComponent(error)}`);
}

export function googleStart(_req: Request, res: Response) {
  if (!isGoogleAuthConfigured) {
    log().warn(
      "Google sign-in requested but GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set",
    );
    return redirectToSignIn(res, "google_not_configured");
  }
  const { url, state, codeVerifier } = createGoogleAuthRequest();
  res.cookie(OAUTH_STATE_COOKIE, state, oauthCookieOptions);
  res.cookie(OAUTH_VERIFIER_COOKIE, codeVerifier, oauthCookieOptions);
  log().debug("redirecting to Google consent screen");
  res.redirect(url);
}

export async function googleCallback(req: Request, res: Response) {
  const expectedState: unknown = req.cookies?.[OAUTH_STATE_COOKIE];
  const codeVerifier: unknown = req.cookies?.[OAUTH_VERIFIER_COOKIE];
  res.clearCookie(OAUTH_STATE_COOKIE, oauthCookieOptions);
  res.clearCookie(OAUTH_VERIFIER_COOKIE, oauthCookieOptions);

  if (!isGoogleAuthConfigured) {
    log().warn("Google callback hit but Google sign-in is not configured");
    return redirectToSignIn(res, "google_not_configured");
  }

  const { code, state, error } = req.query;

  if (error === "access_denied") {
    log().info("user cancelled Google sign-in");
    return redirectToSignIn(res, "google_cancelled");
  }
  if (typeof error === "string") {
    log().warn({ googleError: error }, "Google returned an OAuth error");
    return redirectToSignIn(res, "google_failed");
  }

  if (
    typeof code !== "string" ||
    typeof state !== "string" ||
    typeof expectedState !== "string" ||
    typeof codeVerifier !== "string" ||
    !safeEqual(state, expectedState)
  ) {
    log().warn(
      {
        hasCode: typeof code === "string",
        hasState: typeof state === "string",
        hasStateCookie: typeof expectedState === "string",
        hasVerifierCookie: typeof codeVerifier === "string",
      },
      // Missing cookies usually mean the flow took over 10 minutes, or the
      // browser started on a different host than APP_URL.
      "Google callback rejected: missing or mismatched OAuth state",
    );
    return redirectToSignIn(res, "google_failed");
  }

  try {
    const profile = await exchangeCodeForProfile(code, codeVerifier);
    const user = await authService.signInWithGoogle(profile);
    await startSession(req, res, user.id);
    res.redirect(AFTER_SIGN_IN_PATH);
  } catch (err) {
    log().error({ err }, "Google sign-in failed");
    redirectToSignIn(res, "google_failed");
  }
}
