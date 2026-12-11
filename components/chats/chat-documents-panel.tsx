"use client";

import { Check, Plus, X } from "lucide-react";
import Link from "next/link";
import type { LibraryDocument } from "@/lib/api/documents";
import { ChatDocumentRow } from "./chat-document-row";

/**
 * The documents a chat answers from. Null scope means "all documents",
 * including ones uploaded later. Unchecking a document switches the chat to
 * an explicit selection.
 */
export function ChatDocumentsPanel({
  documents,
  scope,
  onScopeChange,
  onAttach,
  onAsk,
  onClose,
}: {
  documents: LibraryDocument[];
  scope: string[] | null;
  onScopeChange: (scope: string[] | null) => void;
  onAttach: () => void;
  onAsk: (question: string) => void;
  onClose: () => void;
}) {
  const readyIds = documents.filter((d) => d.current).map((d) => d.id);
  const allMode = scope === null;
  const selected = new Set(allMode ? readyIds : scope);
  const selectedReady = readyIds.filter((id) => selected.has(id)).length;

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // A chat must search at least one document. The last checkbox stays on.
    if (next.size === 0) return;
    onScopeChange([...next]);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 px-4 py-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Documents</h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {readyIds.length === 0
              ? "Nothing to search yet"
              : allMode
                ? `Using all ${readyIds.length}`
                : `Using ${selectedReady} of ${readyIds.length}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200"
          aria-label="Hide documents"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No documents yet. Add one with the + button, or from{" "}
            <Link href="/" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              Documents
            </Link>
            .
          </div>
        ) : (
          <>
            <button
              type="button"
              role="checkbox"
              aria-checked={allMode}
              onClick={() => onScopeChange(null)}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-sm transition-colors ${
                allMode
                  ? "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/10 text-indigo-900 dark:text-indigo-300"
                  : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
              }`}
            >
              <span
                className={`grid size-4.5 place-items-center rounded-md border ${
                  allMode
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                }`}
              >
                {allMode && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span className="flex-1 font-medium">All documents</span>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">incl. new uploads</span>
            </button>

            <ul className="space-y-2">
              {documents.map((document) => {
                const ready = Boolean(document.current);
                // In "all" mode, documents still processing join automatically
                // once ready. In a selection, they show as checked if chosen.
                const checked = selected.has(document.id) && (ready || !allMode);
                return (
                  <ChatDocumentRow
                    key={document.id}
                    document={document}
                    checked={checked}
                    disabled={!ready || (checked && selectedReady === 1)}
                    onToggle={() => toggle(document.id)}
                    onAsk={onAsk}
                  />
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className="border-t border-zinc-100 dark:border-zinc-800 p-3">
        <button
          type="button"
          onClick={onAttach}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-3 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 transition-colors hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-indigo-300"
        >
          <Plus className="size-4" /> Add documents
        </button>
      </div>
    </div>
  );
}
