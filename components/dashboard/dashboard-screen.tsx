"use client";

import { FileStack, Files, MessagesSquare } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { isProcessing, retryDocument, type LibraryDocument } from "@/lib/api/documents";
import { useChats } from "@/lib/hooks/use-chats";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useSessionUser } from "@/lib/hooks/use-session-user";
import { useUploadQueue } from "@/lib/hooks/use-upload-queue";
import { clientLogger } from "@/lib/logger";
import { DeleteDocumentDialog } from "../documents/delete-document-dialog";
import { DocumentDetailsPanel } from "../documents/document-details-panel";
import { DocumentLibrary } from "../documents/document-library";
import { UploadDropzone } from "../documents/upload-dropzone";
import { UploadQueue } from "../documents/upload-queue";
import { Alert } from "../ui/alert";
import { StatCard } from "./stat-card";

export function DashboardScreen() {
  const { user } = useSessionUser();
  const { documents, isLoading, error, refresh } = useDocuments();
  const { chats } = useChats();
  const uploads = useUploadQueue();

  // Hold the selection by id, so the panel always shows fresh polled data.
  // ?doc=<id> (e.g. "Open document" on a citation) opens that document.
  const searchParams = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("doc"));
  const [pendingDelete, setPendingDelete] = useState<LibraryDocument | null>(null);
  const selected = documents.find((d) => d.id === selectedId) ?? null;

  const ready = documents.filter((d) => d.current).length;
  const processing = documents.filter(isProcessing).length;
  const pages = documents.reduce((sum, d) => sum + (d.current?.pageCount ?? 0), 0);

  async function handleRetry(document: LibraryDocument) {
    try {
      await retryDocument(document.id);
      await refresh();
    } catch (err) {
      clientLogger.error("retry failed", { err, documentId: document.id });
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Welcome back{user ? `, ${user.name.split(" ")[0]}` : ""}
        </h1>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={Files}
          label="Documents ready"
          value={ready}
          hint={processing ? `${processing} processing` : undefined}
        />
        <StatCard icon={FileStack} label="PDF pages indexed" value={pages} />
        <StatCard icon={MessagesSquare} label="Chats" value={chats.length} />
      </div>

      <section className="space-y-3">
        <UploadDropzone
          onFiles={(files) => uploads.addFiles(files, documents)}
          compact={documents.length > 0}
        />
        <UploadQueue
          items={uploads.items}
          onDecide={uploads.decide}
          onDismiss={uploads.dismiss}
        />
      </section>

      {error ? (
        <Alert>{error.message}</Alert>
      ) : (
        <DocumentLibrary
          documents={documents}
          isLoading={isLoading}
          onOpen={(d) => setSelectedId(d.id)}
          onRetry={handleRetry}
        />
      )}

      <DocumentDetailsPanel
        document={selected}
        onClose={() => setSelectedId(null)}
        onUploadVersion={uploads.addVersion}
        onDelete={setPendingDelete}
      />

      <DeleteDocumentDialog
        document={pendingDelete}
        onClose={() => setPendingDelete(null)}
        onDeleted={() => {
          setPendingDelete(null);
          setSelectedId(null);
          void refresh();
        }}
      />
    </div>
  );
}
