"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut, type User } from "@/lib/api/auth";
import { Button } from "../ui/button";

export function AppHeader({ user }: { user: User }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      router.replace("/sign-in");
      router.refresh();
    }
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="flex items-center gap-2">
        <div className="grid size-7 place-items-center rounded-md bg-zinc-900 text-xs font-bold text-white">
          VL
        </div>
        <span className="text-sm font-semibold text-zinc-900">
          ViralLens Docs
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-zinc-600 sm:inline">
          {user.email}
        </span>
        <Button variant="ghost" onClick={handleSignOut} loading={signingOut}>
          Sign out
        </Button>
      </div>
    </header>
  );
}
