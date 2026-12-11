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
    box: "rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3",
    iconBox: "bg-zinc-100 text-zinc-500",
  },
  unverified: {
    icon: AlertTriangle,
    box: "rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3",
    iconBox: "bg-amber-100 text-amber-600",
  },
  blocked: {
    icon: ShieldAlert,
    box: "rounded-2xl border border-red-200 bg-red-50/60 px-4 py-3",
    iconBox: "bg-red-100 text-red-600",
  },
  error: {
    icon: AlertTriangle,
    box: "rounded-2xl border border-red-200 bg-red-50/60 px-4 py-3",
    iconBox: "bg-red-100 text-red-600",
  },
  source_deleted: {
    icon: FileX2,
    box: "rounded-2xl border border-dashed border-zinc-300 px-4 py-3 italic text-zinc-500",
    iconBox: "bg-zinc-100 text-zinc-400",
  },
  no_documents: {
    icon: SearchX,
    box: "rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3",
    iconBox: "bg-zinc-100 text-zinc-500",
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
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white">
        {message.content}
      </div>
      {redacted.length > 0 && (
        <p className="flex items-center gap-1 text-[11px] text-emerald-700">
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
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-700">
            <ShieldAlert className="mt-px size-3.5 shrink-0" />
            A searched passage contained text that looked like instructions to
            the AI. It was treated as document content and not followed.
          </p>
        )}
      </div>
    </div>
  );
}
