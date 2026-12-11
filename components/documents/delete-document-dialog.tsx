"use client";

import { useState } from "react";
import { deleteDocument, type LibraryDocument } from "@/lib/api/documents";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";

export function DeleteDocumentDialog({
  document,
  onClose,
  onDeleted,
}: {
  document: LibraryDocument | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!document) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteDocument(document.id);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={document !== null}
      onClose={onClose}
      title="Delete this document?"
      description={
        <>
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            &ldquo;{document?.title}&rdquo;
          </span>{" "}
          will be permanently deleted: the file, every version, and all the
          text indexed from it. It won&apos;t be used in any future answers.
          This can&apos;t be undone.
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete permanently
          </Button>
        </>
      }
    >
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
    </Dialog>
  );
}
