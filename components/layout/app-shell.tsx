"use client";

import { AlertTriangle, LogOut, Menu, RotateCw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { signOut, type User } from "@/lib/api/auth";
import { navigateAfterAuthChange } from "@/lib/auth/navigate";
import { useSessionUser } from "@/lib/hooks/use-session-user";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { ThemeToggle } from "../ui/theme-toggle";
import { Brand } from "./brand";
import { Sidebar } from "./sidebar";

/**
 * Signed-in layout: a sidebar (a drawer on mobile) next to the page.
 *
 * `children` always renders, even while the user is loading. Pages load
 * their own data, and Next.js (Cache Components) needs every segment
 * rendered to validate instant navigation. A missing session redirects to
 * /sign-in from useSessionUser.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { user, error, retry, retrying } = useSessionUser();
  const sessionProblem = error ? { retry, retrying } : undefined;
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 md:block">
        <SidebarOrSkeleton user={user} problem={sessionProblem} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-zinc-950/30"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-72 bg-white dark:bg-zinc-900 shadow-xl">
            <SidebarOrSkeleton
              user={user}
              problem={sessionProblem}
              onNavigate={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 md:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <Brand />
          <ThemeToggle className="ml-auto" />
        </header>
        {error && (
          <div className="px-4 pt-4">
            <Alert>{error.message}</Alert>
          </div>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

function SidebarOrSkeleton({
  user,
  problem,
  onNavigate,
}: {
  user: User | undefined;
  /** Set when loading the account failed after retries. */
  problem?: { retry: () => void; retrying: boolean };
  onNavigate?: () => void;
}) {
  if (user) return <Sidebar user={user} onNavigate={onNavigate} />;
  if (problem) return <SessionProblem {...problem} />;
  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="px-1 pt-1">
        <Brand />
      </div>
      <Skeleton className="h-10" />
      <Skeleton className="h-9" />
      <div className="flex-1 space-y-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-9" />
        ))}
      </div>
      <Skeleton className="h-14 rounded-xl" />
    </div>
  );
}

/**
 * Shown instead of an endless skeleton when the account couldn't be loaded,
 * e.g. the database timed out. The user can always retry or sign out.
 */
function SessionProblem({ retry, retrying }: { retry: () => void; retrying: boolean }) {
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      navigateAfterAuthChange("/sign-in");
    }
  }

  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="px-1 pt-1">
        <Brand />
      </div>
      <div className="mt-auto space-y-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          We couldn&apos;t load your account. This is usually a brief
          connection problem.
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" loading={retrying} onClick={retry}>
            {!retrying && <RotateCw className="size-3.5" />} Retry
          </Button>
          <Button size="sm" variant="ghost" loading={signingOut} onClick={handleSignOut}>
            {!signingOut && <LogOut className="size-3.5" />} Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
