"use client";

import { FolderOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { LibraryDocument } from "@/lib/api/documents";
import { EmptyState } from "../ui/empty-state";
import { Skeleton } from "../ui/skeleton";
import { DocumentCard } from "./document-card";

export function DocumentLibrary({
  documents,
  isLoading,
  onOpen,
  onRetry,
}: {
  documents: LibraryDocument[];
  isLoading: boolean;
  onOpen: (document: LibraryDocument) => void;
  onRetry: (document: LibraryDocument) => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.overview?.keyTopics.some((t) => t.toLowerCase().includes(q)),
    );
  }, [documents, query]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Your documents
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Only you can see these. Click one for its overview and versions.
          </p>
        </div>
        {documents.length > 3 && (
          <label className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter documents"
              className="h-9 w-56 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pr-3 pl-9 text-sm outline-none focus:border-zinc-400 dark:focus:border-zinc-500 focus:ring-2 focus:ring-zinc-100 dark:focus:ring-zinc-800"
            />
          </label>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents yet"
          description="Upload contracts, policies, manuals or reports above. Once they're processed, you can ask questions about them in plain language."
        />
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No documents match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onOpen={onOpen}
              onRetry={onRetry}
            />
          ))}
        </div>
      )}
    </section>
  );
}
