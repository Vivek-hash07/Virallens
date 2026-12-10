"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser, type User } from "../api/auth";
import { ApiError } from "../api/client";

type State =
  | { status: "loading" }
  | { status: "authenticated"; user: User }
  | { status: "error"; message: string };

/**
 * Loads the signed-in user. Sends the browser to /sign-in when the session
 * is missing or expired.
 */
export function useCurrentUser(): State {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((user) => {
        if (!cancelled) setState({ status: "authenticated", user });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/sign-in");
          return;
        }
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "Failed to load.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return state;
}
