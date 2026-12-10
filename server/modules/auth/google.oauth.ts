import { z } from "zod";
import { env } from "../../config/env";
import { randomToken, sha256Base64Url } from "../../lib/crypto";
import { getLogger } from "../../lib/logger";

/**
 * Google sign-in with the OAuth 2.0 authorization code flow and PKCE,
 * written directly against Google's endpoints (no auth library).
 */

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const VALID_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";

export function googleRedirectUri(): string {
  return new URL(GOOGLE_CALLBACK_PATH, env.APP_URL).toString();
}

export type GoogleAuthRequest = {
  url: string;
  state: string;
  codeVerifier: string;
};

export function createGoogleAuthRequest(): GoogleAuthRequest {
  const state = randomToken();
  const codeVerifier = randomToken(48);

  const url = new URL(AUTH_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: sha256Base64Url(codeVerifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  return { url: url.toString(), state, codeVerifier };
}

const tokenResponseSchema = z.object({
  id_token: z.string(),
});

const idTokenClaimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  sub: z.string(),
  email: z.email(),
  email_verified: z.boolean(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

export type GoogleProfile = {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

/**
 * Exchanges the authorization code for tokens and returns the verified
 * profile. The ID token comes straight from Google's token endpoint over TLS,
 * authenticated with our client secret, so per OpenID Connect Core 3.1.3.7 its
 * claims can be trusted without checking the signature. We still validate
 * issuer, audience and expiry.
 */
export async function exchangeCodeForProfile(
  code: string,
  codeVerifier: string,
): Promise<GoogleProfile> {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    // Google's error body is safe to log ({ error, error_description }).
    // "redirect_uri_mismatch" means the callback URL in Google Cloud Console
    // does not match APP_URL + /api/auth/google/callback.
    const body = await response.text().catch(() => "");
    getLogger("auth").warn(
      { status: response.status, googleResponse: body.slice(0, 500) },
      "Google token exchange failed",
    );
    throw new Error(`Google token exchange failed (${response.status})`);
  }

  const { id_token } = tokenResponseSchema.parse(await response.json());
  const claims = idTokenClaimsSchema.parse(decodeJwtPayload(id_token));

  if (!VALID_ISSUERS.includes(claims.iss)) {
    throw new Error("Google ID token has an unexpected issuer");
  }
  if (claims.aud !== env.GOOGLE_CLIENT_ID) {
    throw new Error("Google ID token has an unexpected audience");
  }
  if (claims.exp * 1000 < Date.now()) {
    throw new Error("Google ID token has expired");
  }
  if (!claims.email_verified) {
    throw new Error("Google account email is not verified");
  }

  return {
    googleId: claims.sub,
    email: claims.email.toLowerCase(),
    name: claims.name?.trim() || claims.email.split("@")[0],
    avatarUrl: claims.picture ?? null,
  };
}

function decodeJwtPayload(jwt: string): unknown {
  const [, payload] = jwt.split(".");
  if (!payload) throw new Error("Malformed ID token");
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}
