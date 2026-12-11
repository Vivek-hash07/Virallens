"use client";

import { ArrowUpRight, BookOpen, MessageSquarePlus, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import {
  ACCEPTED_EXTENSIONS,
  isProcessing,
  readerUrl,
  type LibraryDocument,
} from "@/lib/api/documents";
import { formatBytes, formatRelativeTime, pluralize } from "@/lib/format";
import { useStartChat } from "@/lib/hooks/use-start-chat";
import { Button } from "../ui/button";
import { SlideOver } from "../ui/slide-over";
import { ProcessingProgress, StatusBadge } from "./document-status";
import { FileTypeIcon, fileTypeLabel } from "./file-type-icon";

export function DocumentDetailsPanel({
  document,
  onClose,
  onUploadVersion,
  onDelete,
}: {
  document: LibraryDocument | null;
  onClose: () => void;
  onUploadVersion: (file: File, documentId: string) => void;
  onDelete: (document: LibraryDocument) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const { startChat, starting } = useStartChat();

  if (!document) return null;
  const shown = document.current ?? document.latest;

  return (
    <SlideOver
      open
      onClose={onClose}
      title={
        <span className="flex items-center gap-3">
          {shown && <FileTypeIcon type={shown.fileType} size="sm" />}
          <span className="truncate">{document.title}</span>
        </span>
      }
      subtitle={
        shown &&
        [
          fileTypeLabel(shown.fileType),
          shown.pageCount ? pluralize(shown.pageCount, "page") : null,
          formatBytes(shown.sizeBytes),
          `uploaded ${formatRelativeTime(document.createdAt)}`,
        ]
          .filter(Boolean)
          .join(" · ")
      }
      footer={
        <>
          <Button
            variant="ghost"
            className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-300"
            onClick={() => onDelete(document)}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
          <div className="flex gap-2">
            {document.current && (
              <Link
                href={readerUrl(document.id)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800/60"
              >
                <BookOpen className="size-4" /> Read
              </Link>
            )}
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              <Upload className="size-4" /> New version
            </Button>
            <Button
              variant="accent"
              disabled={!document.current}
              loading={starting}
              onClick={() => void startChat({ documentIds: [document.id] })}
            >
              {!starting && <MessageSquarePlus className="size-4" />} Ask
            </Button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED_EXTENSIONS.join(",")}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadVersion(file, document.id);
              e.target.value = "";
            }}
          />
        </>
      }
    >
      <div className="space-y-7">
        {isProcessing(document) && document.latest && (
          <section className="rounded-xl border border-indigo-100 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-500/10 p-4">
            <ProcessingProgress version={document.latest} />
          </section>
        )}

        {document.overview ? (
          <>
            <section>
              <SectionTitle>Overview</SectionTitle>
              <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                {document.overview.summary}
              </p>
              {document.overview.keyTopics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {document.overview.keyTopics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-full bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 text-xs text-zinc-700 dark:text-zinc-300"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[11px] text-zinc-400 dark:text-zinc-500">
                AI-generated from the document text. Check the answers in
                chat, which cite their sources.
              </p>
            </section>

            {document.overview.suggestedQuestions.length > 0 && (
              <section>
                <SectionTitle>Questions you could ask</SectionTitle>
                <ul className="space-y-1.5">
                  {document.overview.suggestedQuestions.map((question) => (
                    <li key={question}>
                      <button
                        type="button"
                        onClick={() =>
                          void startChat({ question, documentIds: [document.id] })
                        }
                        className="group flex w-full items-start justify-between gap-3 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2.5 text-left text-sm text-zinc-700 dark:text-zinc-300 transition-colors hover:border-indigo-200 dark:hover:border-indigo-500/30 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10 hover:text-indigo-900 dark:hover:text-indigo-300"
                      >
                        {question}
                        <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-zinc-300 dark:text-zinc-600 group-hover:text-indigo-500" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          document.current && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No overview is available for this document. It&apos;s still
              fully searchable.
            </p>
          )
        )}

        <section>
          <SectionTitle>Versions</SectionTitle>
          <ol className="relative space-y-4 border-l border-zinc-200 dark:border-zinc-800 pl-5">
            {document.versions.map((version) => {
              const isCurrent = version.id === document.current?.id;
              return (
                <li key={version.id} className="relative">
                  <span
                    className={`absolute top-1 -left-[25px] size-2.5 rounded-full ring-4 ring-white dark:ring-zinc-900 ${
                      isCurrent ? "bg-emerald-500" : "bg-zinc-300"
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      Version {version.versionNumber}
                    </span>
                    {isCurrent ? (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Used in answers
                      </span>
                    ) : (
                      <StatusBadge version={version} />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {version.fileName} · {formatBytes(version.sizeBytes)} ·{" "}
                    {formatRelativeTime(version.createdAt)}
                    {version.chunkCount
                      ? ` · ${pluralize(version.chunkCount, "passage")}`
                      : ""}
                  </p>
                  {version.status === "superseded" && (
                    <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                      Removed from search when a newer version replaced it.
                    </p>
                  )}
                  {version.status === "failed" && version.error && (
                    <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">{version.error}</p>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </SlideOver>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
      {children}
    </h3>
  );
}
