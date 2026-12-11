"use client";

import { ArrowUp, Files, Plus } from "lucide-react";
import { useEffect, useRef, type FormEvent } from "react";
import { Spinner } from "../ui/spinner";

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onAttach,
  scopeLabel,
  onScopeClick,
  sending,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (question: string) => void;
  /** The + button: opens the screen's file picker. */
  onAttach: () => void;
  /** e.g. "All documents" or "2 documents". */
  scopeLabel: string;
  onScopeClick: () => void;
  sending?: boolean;
  disabled?: boolean;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);

  // Grow with the content, up to a limit.
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const canSend = !disabled && !sending && value.trim().length > 0;

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (canSend) onSubmit(value.trim());
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="rounded-2xl border border-zinc-300 bg-white shadow-sm transition-shadow focus-within:border-zinc-400 focus-within:shadow-md">
        <textarea
          ref={textarea}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          rows={1}
          placeholder="Ask a question about your documents…"
          className="block max-h-[200px] w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
          aria-label="Your question"
        />
        <div className="flex items-center justify-between gap-2 p-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onAttach}
              className="grid size-8 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Add documents"
              title="Add documents (PDF, DOCX, TXT)"
            >
              <Plus className="size-4.5" />
            </button>
            <button
              type="button"
              onClick={onScopeClick}
              className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              title="Choose which documents to use"
            >
              <Files className="size-3.5" />
              {scopeLabel}
            </button>
          </div>
          <button
            type="submit"
            disabled={!canSend}
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:bg-zinc-200 disabled:text-zinc-400"
            aria-label="Send"
          >
            {sending ? <Spinner /> : <ArrowUp className="size-4" />}
          </button>
        </div>
      </div>
    </form>
  );
}
