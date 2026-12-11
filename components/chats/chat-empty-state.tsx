"use client";

import { ArrowUpRight, FileUp, MessagesSquare } from "lucide-react";
import Link from "next/link";
import type { LibraryDocument } from "@/lib/api/documents";

/** Suggestions come from the overviews generated for the user's documents. */
export function ChatEmptyState({
  documents,
  onPick,
}: {
  documents: LibraryDocument[];
  onPick: (question: string) => void;
}) {
  const ready = documents.filter((d) => d.current);
  const suggestions = ready
    .flatMap((d) =>
      (d.overview?.suggestedQuestions ?? [])
        .slice(0, 2)
        .map((q) => ({ question: q, source: d.title })),
    )
    .slice(0, 4);

  if (ready.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
        <div className="grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-600">
          <FileUp className="size-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-zinc-900">
          Upload a document first
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Answers come only from your documents, so add one to get started.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Go to documents
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
        <MessagesSquare className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-zinc-900">
        Ask anything about your documents
      </h2>
      <p className="mt-1 text-sm text-zinc-500">
        Searching {ready.length} document{ready.length === 1 ? "" : "s"}. If
        the answer isn&apos;t in them, you&apos;ll be told so. No guessing.
      </p>

      {suggestions.length > 0 && (
        <div className="mt-8 grid w-full gap-2 text-left sm:grid-cols-2">
          {suggestions.map(({ question, source }) => (
            <button
              key={question}
              type="button"
              onClick={() => onPick(question)}
              className="group rounded-xl border border-zinc-200 bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2 text-sm text-zinc-800">
                {question}
                <ArrowUpRight className="size-4 shrink-0 text-zinc-300 group-hover:text-indigo-500" />
              </div>
              <div className="mt-1.5 truncate text-xs text-zinc-400">
                from {source}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
