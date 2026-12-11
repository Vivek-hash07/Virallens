"use client";

import {
  AlertTriangle,
  FileX2,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import type { ChatMessage as Message } from "@/lib/api/chats";
import { CitationList } from "./citation-list";
import { MarkdownAnswer } from "./markdown-answer";

const PII_LABELS: Record<string, string> = {
  credit_card: "a card number",
  ssn: "a Social Security number",
  iban: "a bank account number",
  secret: "an API key or secret",
};

type Tone = { icon: LucideIcon; box: string; iconBox: string };

const OUTCOME_STYLE: Partial<Record<NonNullable<Message["metadata"]>["outcome"] & string, Tone>> = {
  not_found: {
    icon: SearchX,
    box: "rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 px-4 py-3",
    iconBox: "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400",
  },
  unverified: {
    icon: AlertTriangle,
    box: "rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 px-4 py-3",
    iconBox: "bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400",
  },
  blocked: {
    icon: ShieldAlert,
    box: "rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/10 px-4 py-3",
    iconBox: "bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400",
  },
  error: {
    icon: AlertTriangle,
    box: "rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/10 px-4 py-3",
    iconBox: "bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400",
  },
  source_deleted: {
    icon: FileX2,
    box: "rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 px-4 py-3 italic text-zinc-500 dark:text-zinc-400",
    iconBox: "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500",
  },
  no_documents: {
    icon: SearchX,
    box: "rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 px-4 py-3",
    iconBox: "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400",
  },
};

export function ChatMessage({ message }: { message: Message }) {
  if (message.role === "user") return <UserMessage message={message} />;
  return <AssistantMessage message={message} />;
}

function UserMessage({ message }: { message: Message }) {
  const redacted = message.metadata?.piiRedacted ?? [];
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white">
        {message.content}
      </div>
      {redacted.length > 0 && (
        <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="size-3.5" />
          We hid {redacted.map((t) => PII_LABELS[t] ?? t).join(" and ")} before
          storing your message or sending it to the AI.
        </p>
      )}
    </div>
  );
}

function AssistantMessage({ message }: { message: Message }) {
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const outcome = message.metadata?.outcome ?? "answered";
  const style = OUTCOME_STYLE[outcome];
  const Icon = style?.icon ?? Sparkles;
  const idPrefix = `msg-${message.id}`;

  function cite(ref: number) {
    setHighlighted(ref);
    document
      .getElementById(`${idPrefix}-${ref}`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    window.setTimeout(() => setHighlighted((h) => (h === ref ? null : h)), 1600);
  }

  return (
    <div className="flex gap-3">
      <div
        className={`grid size-8 shrink-0 place-items-center rounded-xl ${
          style?.iconBox ?? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
        }`}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-3 pt-1">
        <div className={style?.box}>
          <MarkdownAnswer content={message.content} onCite={cite} />
        </div>

        {message.citations.length > 0 && (
          <CitationList
            citations={message.citations}
            label={outcome === "unverified" ? "Closest passages (not verified)" : "Sources"}
            highlighted={highlighted}
            idPrefix={idPrefix}
          />
        )}

        {outcome === "answered" && (message.metadata?.suspiciousSources ?? 0) > 0 && (
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
            <ShieldAlert className="mt-px size-3.5 shrink-0" />
            A searched passage contained text that looked like instructions to
            the AI. It was treated as document content and not followed.
          </p>
        )}
      </div>
    </div>
  );
}
