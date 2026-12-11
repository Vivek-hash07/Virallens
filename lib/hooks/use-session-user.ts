"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import { getCurrentUser, type User } from "../api/auth";
import { ApiError } from "../api/client";

export const SESSION_USER_KEY = "/api/auth/me";

/**
 * The signed-in user, shared through SWR's cache. Sends the browser to
 * /sign-in when the session is missing or expired.
 */
export function useSessionUser() {
  const router = useRouter();
  const { data, error, isLoading } = useSWR<User>(
    SESSION_USER_KEY,
    getCurrentUser,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  const unauthorized = error instanceof ApiError && error.status === 401;
  useEffect(() => {
    if (unauthorized) router.replace("/sign-in");
  }, [unauthorized, router]);

  return {
    user: data,
    isLoading: isLoading || unauthorized,
    error: unauthorized ? undefined : (error as Error | undefined),
  };
}
