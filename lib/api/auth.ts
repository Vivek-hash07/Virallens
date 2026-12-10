import { apiFetch } from "./client";

export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
};

type UserResponse = { user: User };

export type SignUpPayload = { name: string; email: string; password: string };
export type SignInPayload = { email: string; password: string };

export const GOOGLE_SIGN_IN_URL = "/api/auth/google";

export async function signUp(payload: SignUpPayload): Promise<User> {
  const { user } = await apiFetch<UserResponse>("/api/auth/sign-up", {
    method: "POST",
    json: payload,
  });
  return user;
}

export async function signIn(payload: SignInPayload): Promise<User> {
  const { user } = await apiFetch<UserResponse>("/api/auth/sign-in", {
    method: "POST",
    json: payload,
  });
  return user;
}

export async function signOut(): Promise<void> {
  await apiFetch<void>("/api/auth/sign-out", { method: "POST" });
}

export async function getCurrentUser(): Promise<User> {
  const { user } = await apiFetch<UserResponse>("/api/auth/me");
  return user;
}
