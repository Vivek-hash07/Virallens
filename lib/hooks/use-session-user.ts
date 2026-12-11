"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { getCurrentUser, type User } from "../api/auth";
import { ApiError } from "../api/client";
import { navigateAfterAuthChange } from "../auth/navigate";

export const SESSION_USER_KEY = "/api/auth/me";

const MAX_RETRIES = 3;

/**
 * The signed-in user, shared through SWR's cache.
 * - 401 (missing or expired session): full navigation to /sign-in.
 * - Other errors (e.g. a slow database right after sign-up): retried with
 *   backoff, then surfaced with `retry`, so the UI never spins forever.
 */
export function useSessionUser() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<User>(
    SESSION_USER_KEY,
    getCurrentUser,
    {
      revalidateOnFocus: false,
      onErrorRetry: (err, _key, _config, revalidate, { retryCount }) => {
        if (err instanceof ApiError && err.status === 401) return;
        if (retryCount >= MAX_RETRIES) return;
        setTimeout(() => void revalidate({ retryCount }), 1000 * 2 ** retryCount);
      },
    },
  );

  const unauthorized = error instanceof ApiError && error.status === 401;
  useEffect(() => {
    if (unauthorized) navigateAfterAuthChange("/sign-in");
  }, [unauthorized]);

  return {
    user: data,
    isLoading: isLoading || unauthorized,
    error: unauthorized || data ? undefined : (error as Error | undefined),
    retrying: isValidating,
    retry: () => void mutate(),
  };
}
