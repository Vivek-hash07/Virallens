"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef, type FormEvent } from "react";

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  disabled,
  notice,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (question: string) => void;
  disabled?: boolean;
  /** Shown under the input, e.g. why sending is unavailable. */
  notice?: string;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);

  // Grow with the content, up to a limit.
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const canSend = !disabled && value.trim().length > 0;

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (canSend) onSubmit(value.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm transition-shadow focus-within:border-zinc-400 focus-within:shadow-md">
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
          className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
          aria-label="Your question"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:bg-zinc-200 disabled:text-zinc-400"
          aria-label="Send"
        >
          <ArrowUp className="size-4" />
        </button>
      </div>
      <p className="px-1 text-center text-[11px] text-zinc-400">
        {notice ??
          "Answers come only from your documents and cite their sources. Enter to send, Shift+Enter for a new line."}
      </p>
    </form>
  );
}
