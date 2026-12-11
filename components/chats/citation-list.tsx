import { FileText } from "lucide-react";
import type { Citation } from "@/lib/api/chats";

export function CitationList({
  citations,
  label,
  highlighted,
  idPrefix,
}: {
  citations: Citation[];
  label: string;
  highlighted: number | null;
  /** Unique per message, so markers scroll to this message's cards. */
  idPrefix: string;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        {label}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {citations.map((c) => {
          const location = [c.page ? `p. ${c.page}` : null, c.heading]
            .filter(Boolean)
            .join(" · ");
          return (
            <div
              key={c.ref}
              id={`${idPrefix}-${c.ref}`}
              className={`rounded-xl border bg-white p-3 transition-all duration-300 ${
                highlighted === c.ref
                  ? "border-indigo-400 shadow-md ring-2 ring-indigo-100"
                  : "border-zinc-200"
              }`}
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="grid size-5 shrink-0 place-items-center rounded-md bg-indigo-100 text-[10px] font-semibold text-indigo-700">
                  {c.ref}
                </span>
                <FileText className="size-3.5 shrink-0 text-zinc-400" />
                <span className="truncate font-medium text-zinc-900">{c.documentTitle}</span>
                {location && <span className="shrink-0 truncate text-zinc-400">· {location}</span>}
              </div>
              <blockquote className="mt-2 border-l-2 border-zinc-200 pl-2.5 text-xs leading-relaxed whitespace-pre-line text-zinc-600">
                {c.excerpt}
              </blockquote>
            </div>
          );
        })}
      </div>
    </div>
  );
}
