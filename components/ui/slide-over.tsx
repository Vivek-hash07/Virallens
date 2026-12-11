"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

type SlideOverProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

/** A right-hand side panel for details, over a dimmed backdrop. */
export function SlideOver({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: SlideOverProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40">
      <div
        className="animate-fade-in absolute inset-0 bg-zinc-950/30"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        className="animate-slide-in absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-white dark:bg-zinc-900 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 px-6 py-5">
          <div className="min-w-0">
            <div className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {title}
            </div>
            {subtitle && (
              <div className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 dark:text-zinc-500 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="flex items-center justify-between gap-2 border-t border-zinc-100 dark:border-zinc-800 px-6 py-4">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}
