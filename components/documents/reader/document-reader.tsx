"use client";

import { AlertTriangle, ArrowLeft, ExternalLink, MessageSquarePlus, Quote } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import useSWR from "swr";
import {
  documentContentKey,
  getDocumentContent,
  originalFileUrl,
  type DocumentContent,
} from "@/lib/api/documents";
import { pluralize } from "@/lib/format";
import { useStartChat } from "@/lib/hooks/use-start-chat";
import { locatePhrases } from "@/lib/text/locate-quote";
import { safeRedirectPath } from "../../auth/safe-redirect";
import { HighlightedText } from "../../chats/highlighted-text";
import { Alert } from "../../ui/alert";
import { Button } from "../../ui/button";
import { Spinner } from "../../ui/spinner";
import { FileTypeIcon, fileTypeLabel } from "../file-type-icon";

type Target = { sectionIndex: number; phrases: string[]; fallbackToLine: boolean } | null;

/**
 * Which section holds the cited quote. Prefer the cited page (exact match,
 * then best line), then any section with an exact match.
 */
function findTarget(content: DocumentContent, page: number | null, quote: string | null): Target {
  if (!quote) return null;
  const phrases = quote.split(" … ").filter(Boolean);
  const onPage = content.sections.findIndex((s) => s.page === page);

  if (onPage !== -1) {
    if (locatePhrases(content.sections[onPage].text, phrases).length > 0) {
      return { sectionIndex: onPage, phrases, fallbackToLine: false };
    }
  }
  const anywhere = content.sections.findIndex(
    (s) => locatePhrases(s.text, phrases).length > 0,
  );
  if (anywhere !== -1) return { sectionIndex: anywhere, phrases, fallbackToLine: false };
  if (onPage !== -1 && locatePhrases(content.sections[onPage].text, phrases, { fallbackToLine: true }).length > 0) {
    return { sectionIndex: onPage, phrases, fallbackToLine: true };
  }
  return null;
}

export function DocumentReader() {
  const { documentId } = useParams<{ documentId: string }>();
  const searchParams = useSearchParams();
  const quote = searchParams.get("q");
  const page = Number(searchParams.get("page")) || null;
  const citedVersionId = searchParams.get("v");
  // Return to where the reader was opened from (e.g. the chat), else the library.
  // safeRedirectPath allows same-site paths only, so ?from= can't redirect off-site.
  const backHref = safeRedirectPath(searchParams.get("from"), "/");
  const backLabel = backHref.startsWith("/chats/") ? "Back to chat" : "Back to documents";

  const { data: content, error, isLoading } = useSWR(documentContentKey(documentId), () =>
    getDocumentContent(documentId),
  );
  const { startChat, starting } = useStartChat();
  const scrolled = useRef(false);

  const target = useMemo(
    () => (content ? findTarget(content, page, quote) : null),
    [content, page, quote],
  );
  const olderVersion = Boolean(content && citedVersionId && citedVersionId !== content.versionId);

  // Once rendered, bring the highlighted quote (or the cited page) into view.
  useEffect(() => {
    if (!content || scrolled.current) return;
    scrolled.current = true;
    const el =
      document.querySelector("mark[data-quote-highlight]") ??
      (page ? document.getElementById(`page-${page}`) : null);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [content, page]);

  if (isLoading) {
    return (
      <div className="grid h-full place-items-center text-zinc-400 dark:text-zinc-500">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (error || !content) {
    return (
      <div className="mx-auto mt-24 max-w-md space-y-4 px-6">
        <Alert>{error?.message ?? "Couldn't open this document."}</Alert>
        <Link href={backHref} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          {backLabel}
        </Link>
      </div>
    );
  }

  const meta = [
    fileTypeLabel(content.fileType),
    content.pageCount ? pluralize(content.pageCount, "page") : null,
    `v${content.versionNumber}`,
    content.fileName,
  ].filter(Boolean);

  return (
    <div className="flex h-full flex-col">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 dark:border-zinc-800 dark:bg-zinc-900/90">
        <Link
          href={backHref}
          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          aria-label={backLabel}
          title={backLabel}
        >
          <ArrowLeft className="size-4" />
        </Link>
        <FileTypeIcon type={content.fileType} size="sm" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {content.title}
          </h1>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{meta.join(" · ")}</p>
        </div>
        <a
          href={originalFileUrl(content.documentId, content.fileType === "pdf" ? page : null)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-300 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ExternalLink className="size-3.5" /> Open original
        </a>
        <Button
          size="sm"
          variant="accent"
          loading={starting}
          onClick={() => void startChat({ documentIds: [content.documentId] })}
        >
          {!starting && <MessageSquarePlus className="size-3.5" />} Ask about this
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 sm:px-6">
          {quote && (
            <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Quote className="size-3.5" />
                Cited passage{page ? ` · Page ${page}` : ""}
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                {quote}
              </p>
              {olderVersion && (
                <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-px size-3.5 shrink-0" />
                  The answer cited an older version. This is version {content.versionNumber},
                  so the passage may have changed.
                </p>
              )}
              {!target && (
                <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-px size-3.5 shrink-0" />
                  The exact passage isn&apos;t in this version of the document.
                </p>
              )}
            </div>
          )}

          {content.sections.map((section, i) => {
            const isTarget = target?.sectionIndex === i;
            return (
              <section
                key={i}
                id={section.page ? `page-${section.page}` : undefined}
                className={`scroll-mt-20 rounded-xl border bg-white p-5 dark:bg-zinc-900 ${
                  isTarget
                    ? "border-indigo-300 shadow-md ring-2 ring-indigo-100 dark:border-indigo-500/50 dark:ring-indigo-500/20"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                {section.page && (
                  <div className="mb-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    <span>Page {section.page}</span>
                    {isTarget && (
                      <span className="normal-case tracking-normal text-indigo-600 dark:text-indigo-400">
                        Cited in your answer
                      </span>
                    )}
                  </div>
                )}
                <div className="font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words text-zinc-800 dark:text-zinc-200">
                  {isTarget && target ? (
                    <HighlightedText
                      text={section.text}
                      phrases={target.phrases}
                      fallbackToLine={target.fallbackToLine}
                      markClassName="animate-cite-pulse rounded bg-amber-200 px-0.5 text-zinc-900 ring-2 ring-amber-300 dark:bg-amber-400/30 dark:text-amber-50 dark:ring-amber-400/40"
                    />
                  ) : (
                    section.text
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
