"use client";

import { ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { isProcessing, type LibraryDocument } from "@/lib/api/documents";
import { pluralize } from "@/lib/format";
import { StatusBadge } from "../documents/document-status";
import { FileTypeIcon } from "../documents/file-type-icon";

export function ChatDocumentRow({
  document,
  checked,
  disabled,
  onToggle,
  onAsk,
}: {
  document: LibraryDocument;
  checked: boolean;
  /** Not selectable (still processing, failed, or the last one selected). */
  disabled: boolean;
  onToggle: () => void;
  onAsk: (question: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const version = document.current ?? document.latest;
  if (!version) return null;

  const notReady = !document.current;
  const meta = notReady
    ? null
    : version.pageCount
      ? pluralize(version.pageCount, "page")
      : version.fileType.toUpperCase();

  return (
    <li
      className={`rounded-xl border transition-colors ${
        checked && !notReady
          ? "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-500/10"
          : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
      }`}
    >
      <div className="flex items-center gap-2.5 p-2.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Use "${document.title}" in this chat`}
          disabled={disabled}
          onClick={onToggle}
          className={`grid size-4.5 shrink-0 place-items-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            checked
              ? "border-indigo-600 bg-indigo-600 text-white"
              : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400"
          }`}
        >
          {checked && <Check className="size-3" strokeWidth={3} />}
        </button>
        <FileTypeIcon type={version.fileType} size="sm" />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-1 text-left"
          aria-expanded={expanded}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {document.title}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {notReady || isProcessing(document) ? (
                <StatusBadge version={document.latest ?? version} />
              ) : (
                meta
              )}
            </div>
          </div>
          <ChevronDown
            className={`size-4 shrink-0 text-zinc-400 dark:text-zinc-500 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {expanded && (
        <div className="animate-fade-in space-y-2.5 border-t border-zinc-100 dark:border-zinc-800 px-3 py-3">
          {document.overview ? (
            <>
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {document.overview.summary}
              </p>
              {document.overview.suggestedQuestions.length > 0 && (
                <ul className="space-y-1">
                  {document.overview.suggestedQuestions.slice(0, 3).map((q) => (
                    <li key={q}>
                      <button
                        type="button"
                        onClick={() => onAsk(q)}
                        className="group flex w-full items-start gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 hover:text-indigo-700 dark:hover:text-indigo-300"
                      >
                        <ArrowUpRight className="mt-px size-3.5 shrink-0 text-zinc-300 dark:text-zinc-600 group-hover:text-indigo-500" />
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : document.latest?.status === "failed" ? (
            <p className="text-xs text-red-600 dark:text-red-400">{document.latest.error}</p>
          ) : notReady ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Still processing. It can be used once it&apos;s ready.
            </p>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">No overview available.</p>
          )}
        </div>
      )}
    </li>
  );
}
