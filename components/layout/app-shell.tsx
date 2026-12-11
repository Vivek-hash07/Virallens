"use client";

import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { User } from "@/lib/api/auth";
import { useSessionUser } from "@/lib/hooks/use-session-user";
import { Alert } from "../ui/alert";
import { Skeleton } from "../ui/skeleton";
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
  const { user, error } = useSessionUser();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-zinc-200 bg-white md:block">
        <SidebarOrSkeleton user={user} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-zinc-950/30"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            <SidebarOrSkeleton
              user={user}
              onNavigate={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-zinc-200 bg-white px-4 md:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <Brand />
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
  onNavigate,
}: {
  user: User | undefined;
  onNavigate?: () => void;
}) {
  if (user) return <Sidebar user={user} onNavigate={onNavigate} />;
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
