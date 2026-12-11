"use client";

import { ArrowUpRight, FileUp, MessagesSquare } from "lucide-react";
import type { LibraryDocument } from "@/lib/api/documents";

/**
 * Shown before the first message. Suggestions come from the overviews of the
 * documents this chat uses.
 */
export function ChatEmptyState({
  documents,
  onPick,
  onAttach,
}: {
  /** The ready documents in this chat's scope. */
  documents: LibraryDocument[];
  onPick: (question: string) => void;
  onAttach: () => void;
}) {
  const suggestions = documents
    .flatMap((d) =>
      (d.overview?.suggestedQuestions ?? [])
        .slice(0, 2)
        .map((q) => ({ question: q, source: d.title })),
    )
    .slice(0, 4);

  if (documents.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
        <div className="grid size-12 place-items-center rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <FileUp className="size-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Add a document to get started
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Answers come only from your documents.
        </p>
        <button
          type="button"
          onClick={onAttach}
          className="mt-5 rounded-lg bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:hover:bg-zinc-200"
        >
          Upload a document
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
        <MessagesSquare className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        Ask anything about your documents
      </h2>

      {suggestions.length > 0 && (
        <div className="mt-8 grid w-full gap-2 text-left sm:grid-cols-2">
          {suggestions.map(({ question, source }) => (
            <button
              key={question}
              type="button"
              onClick={() => onPick(question)}
              className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 transition-all hover:-translate-y-0.5 hover:border-indigo-200 dark:hover:border-indigo-500/30 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2 text-sm text-zinc-800 dark:text-zinc-200">
                {question}
                <ArrowUpRight className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600 group-hover:text-indigo-500" />
              </div>
              <div className="mt-1.5 truncate text-xs text-zinc-400 dark:text-zinc-500">
                from {source}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
