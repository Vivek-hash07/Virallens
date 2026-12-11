"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import type { UploadItem } from "@/lib/hooks/use-upload-queue";
import { formatBytes } from "@/lib/format";
import { Button } from "../ui/button";
import { ProgressBar } from "../ui/progress-bar";

export function UploadQueue({
  items,
  onDecide,
  onDismiss,
}: {
  items: UploadItem[];
  onDecide: (id: string, choice: "new-version" | "new-document") => void;
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="animate-pop-in rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {item.file.name}
                </span>
                <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                  {formatBytes(item.file.size)}
                </span>
              </div>
              <StatusLine item={item} />
            </div>
            {(item.status === "error" || item.status === "needs-decision") && (
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                className="rounded-md p-1 text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200"
                aria-label="Dismiss"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {item.status === "uploading" && (
            <div className="mt-2.5">
              <ProgressBar value={item.progress} />
            </div>
          )}

          {item.status === "needs-decision" && item.match && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="accent"
                onClick={() => onDecide(item.id, "new-version")}
              >
                Replace as new version
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDecide(item.id, "new-document")}
              >
                Keep both
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function StatusLine({ item }: { item: UploadItem }) {
  switch (item.status) {
    case "uploading":
      return (
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          {item.targetDocumentId ? "Uploading new version" : "Uploading"} ·{" "}
          {Math.round(item.progress * 100)}%
        </p>
      );
    case "processing":
      return (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-3.5" /> Uploaded. Processing below.
        </p>
      );
    case "needs-decision":
      return (
        <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
          You already have{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            &ldquo;{item.match?.title}&rdquo;
          </span>
          . Is this a newer version of it? A new version replaces the old one
          in answers.
        </p>
      );
    case "error":
      return (
        <p className="mt-0.5 flex items-start gap-1 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="mt-px size-3.5 shrink-0" /> {item.error}
        </p>
      );
  }
}
