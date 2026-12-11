"use client";

import { AlertCircle, Layers, RotateCw } from "lucide-react";
import { isProcessing, type LibraryDocument } from "@/lib/api/documents";
import { formatRelativeTime, pluralize } from "@/lib/format";
import { ProcessingProgress, StatusBadge } from "./document-status";
import { FileTypeIcon, fileTypeLabel } from "./file-type-icon";

export function DocumentCard({
  document,
  onOpen,
  onRetry,
}: {
  document: LibraryDocument;
  onOpen: (document: LibraryDocument) => void;
  onRetry: (document: LibraryDocument) => void;
}) {
  const latest = document.latest;
  if (!latest) return null;

  const shown = document.current ?? latest;
  const processing = isProcessing(document);
  const failed = latest.status === "failed";
  // A new version is processing (or failed) while an older one still answers.
  const pendingNewVersion =
    document.current && latest.id !== document.current.id;

  const meta = [
    fileTypeLabel(shown.fileType),
    shown.pageCount ? pluralize(shown.pageCount, "page") : null,
    `v${shown.versionNumber}`,
    formatRelativeTime(latest.createdAt),
  ].filter(Boolean);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(document)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(document)}
      className="group flex cursor-pointer flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-zinc-300 dark:hover:border-zinc-600 hover:shadow-md focus-visible:outline-2 focus-visible:outline-indigo-600"
    >
      <div className="flex items-start gap-3">
        <FileTypeIcon type={shown.fileType} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {document.title}
            </h3>
            <StatusBadge version={document.current && !processing && !failed ? document.current : latest} />
          </div>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">{meta.join(" · ")}</p>
        </div>
      </div>

      <div className="mt-3 min-h-10">
        {processing ? (
          <>
            {pendingNewVersion && (
              <p className="mb-2 flex items-center gap-1 text-xs text-indigo-700 dark:text-indigo-300">
                <Layers className="size-3.5" /> v{latest.versionNumber} is
                processing. Answers use v{document.current!.versionNumber}
                {" "}until it&apos;s ready.
              </p>
            )}
            <ProcessingProgress version={latest} />
          </>
        ) : failed ? (
          <div className="flex items-start justify-between gap-3">
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-red-600 dark:text-red-400">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                {pendingNewVersion && `v${latest.versionNumber} failed: `}
                {latest.error}
              </span>
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRetry(document);
              }}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 ring-1 ring-zinc-200 dark:ring-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
            >
              <RotateCw className="size-3" /> Retry
            </button>
          </div>
        ) : document.overview ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {document.overview.summary}
          </p>
        ) : (
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            {pluralize(shown.chunkCount ?? 0, "passage")} indexed
          </p>
        )}
      </div>
    </div>
  );
}
