"use client";

import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppHeader } from "../layout/app-header";
import { Alert } from "../ui/alert";
import { Spinner } from "../ui/spinner";

/** Signed-in home. Placeholder until the documents and chat modules land. */
export function HomeScreen() {
  const state = useCurrentUser();

  if (state.status === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center text-zinc-400">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto mt-24 max-w-md px-6">
        <Alert>{state.message}</Alert>
      </div>
    );
  }

  const firstName = state.user.name.split(" ")[0];

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50">
      <AppHeader user={state.user} />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Hi {firstName}, you&apos;re signed in.
        </h1>
        <p className="text-sm text-zinc-500">
          Document upload and chat are coming next.
        </p>
      </main>
    </div>
  );
}
