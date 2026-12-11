"use client";

import { ArrowUpRight, BookOpen, ChevronDown, Hash, History, Quote } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Citation } from "@/lib/api/chats";
import { readerUrl, type FileType, type LibraryDocument } from "@/lib/api/documents";
import { FileTypeIcon } from "../documents/file-type-icon";
import { HighlightedText } from "./highlighted-text";

function fileTypeOf(fileName: string | undefined): FileType {
  const ext = fileName?.split(".").pop()?.toLowerCase();
  return ext === "docx" ? "docx" : ext === "txt" ? "txt" : "pdf";
}

/**
 * One source behind an answer: where it is (document, page or section,
 * version), the exact verified quote, and the surrounding passage on demand.
 */
export function CitationCard({
  citation,
  document,
  highlighted,
  expanded,
  onToggle,
  id,
}: {
  citation: Citation;
  /** The library entry, if the document still exists (for version info). */
  document: LibraryDocument | undefined;
  highlighted: boolean;
  expanded: boolean;
  onToggle: () => void;
  id: string;
}) {
  const [copied, setCopied] = useState(false);
  // The chat this card is in. The reader's back button returns here.
  const pathname = usePathname();
  const version = document?.versions.find((v) => v.id === citation.versionId);
  const updatedSince =
    document?.current && document.current.id !== citation.versionId;
  const quotes = citation.excerpt.split(" … ");
  const location = citation.page
    ? { icon: BookOpen, label: `Page ${citation.page}` }
    : citation.heading
      ? { icon: Hash, label: citation.heading }
      : null;

  async function copyQuote() {
    await navigator.clipboard.writeText(citation.excerpt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <article
      id={id}
      className={`overflow-hidden rounded-xl border bg-white transition-all duration-300 dark:bg-zinc-900 ${
        highlighted
          ? "border-indigo-400 shadow-md ring-2 ring-indigo-100 dark:border-indigo-500 dark:ring-indigo-500/20"
          : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <header className="flex items-start gap-3 p-3 pb-2">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-indigo-600 text-[11px] font-semibold text-white">
          {citation.ref}
        </span>
        <FileTypeIcon type={fileTypeOf(citation.fileName)} size="sm" />
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {citation.documentTitle}
          </h4>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {location && (
              <span className="inline-flex max-w-[14rem] items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                <location.icon className="size-3 shrink-0" />
                <span className="truncate">{location.label}</span>
              </span>
            )}
            {version && (
              <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                v{version.versionNumber}
              </span>
            )}
            {citation.fileName && <span className="truncate">{citation.fileName}</span>}
            {updatedSince && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                title="A newer version of this document was uploaded after this answer. Ask again to use it."
              >
                <History className="size-3" /> Updated since
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="px-3 pb-3">
        <blockquote className="relative rounded-lg bg-zinc-50 py-2.5 pr-3 pl-8 text-[13px] leading-relaxed text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">
          <Quote className="absolute top-2.5 left-2.5 size-3.5 text-zinc-300 dark:text-zinc-600" />
          {quotes.map((q, i) => (
            <span key={i} className="block whitespace-pre-line">
              {q}
            </span>
          ))}
        </blockquote>

        {expanded && citation.context && (
          <div className="animate-fade-in mt-2 rounded-lg border border-zinc-200 p-3 text-xs leading-relaxed whitespace-pre-line text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              In context
            </div>
            <HighlightedText text={citation.context} phrases={quotes} />
          </div>
        )}

        <footer className="mt-2.5 flex items-center gap-1">
          {citation.context && (
            <button
              type="button"
              onClick={onToggle}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              aria-expanded={expanded}
            >
              <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
              {expanded ? "Hide context" : "Show context"}
            </button>
          )}
          <button
            type="button"
            onClick={() => void copyQuote()}
            className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {copied ? "Copied" : "Copy quote"}
          </button>
          {document && (
            <Link
              href={readerUrl(document.id, {
                page: citation.page,
                quote: citation.excerpt,
                versionId: citation.versionId,
                from: pathname,
              })}
              className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
            >
              Open document <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </footer>
      </div>
    </article>
  );
}
