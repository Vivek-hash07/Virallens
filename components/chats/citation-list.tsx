"use client";

import { ChevronDown, Library } from "lucide-react";
import { useState } from "react";
import type { Citation } from "@/lib/api/chats";
import { useDocuments } from "@/lib/hooks/use-documents";
import { CitationCard } from "./citation-card";

/**
 * Sources under an answer. Clicking a [n] marker in the answer sets
 * `highlighted`, which scrolls to the matching card, highlights it and
 * expands its context.
 */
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
  const { documents } = useDocuments();
  // Collapsed by default. A [n] marker click, or the header, opens it.
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const documentCount = new Set(citations.map((c) => c.documentId)).size;

  // A marker click opens the list and that card's context.
  const [lastHighlight, setLastHighlight] = useState<number | null>(null);
  if (highlighted !== lastHighlight) {
    setLastHighlight(highlighted);
    if (highlighted !== null) {
      setOpen(true);
      setExpanded((prev) => new Set(prev).add(highlighted));
    }
  }

  function toggle(ref: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  }

  return (
    <section className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
        aria-expanded={open}
      >
        <Library className="size-3.5" />
        {label}
        <span className="font-normal normal-case tracking-normal">
          · {citations.length} passage{citations.length === 1 ? "" : "s"} from{" "}
          {documentCount} document{documentCount === 1 ? "" : "s"}
        </span>
        <ChevronDown className={`size-3.5 transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>

      {open && (
        <div className="grid gap-2 lg:grid-cols-2">
          {citations.map((citation) => (
            <CitationCard
              key={citation.ref}
              id={`${idPrefix}-${citation.ref}`}
              citation={citation}
              document={documents.find((d) => d.id === citation.documentId)}
              highlighted={highlighted === citation.ref}
              expanded={expanded.has(citation.ref)}
              onToggle={() => toggle(citation.ref)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
