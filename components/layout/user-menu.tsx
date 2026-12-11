"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut, type User } from "@/lib/api/auth";
import { Spinner } from "../ui/spinner";

export function UserMenu({ user }: { user: User }) {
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

  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-2.5">
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- external Google avatar, tiny
        <img
          src={user.avatarUrl}
          alt=""
          className="size-8 rounded-full"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="grid size-8 place-items-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
          {initials}
        </div>
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-medium text-zinc-900">
          {user.name}
        </div>
        <div className="truncate text-xs text-zinc-500">{user.email}</div>
      </div>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
        aria-label="Sign out"
        title="Sign out"
      >
        {signingOut ? <Spinner /> : <LogOut className="size-4" />}
      </button>
    </div>
  );
}
