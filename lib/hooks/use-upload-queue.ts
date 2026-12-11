"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import {
  ACCEPTED_EXTENSIONS,
  DOCUMENTS_KEY,
  MAX_UPLOAD_MB,
  titleFromFileName,
  type LibraryDocument,
} from "../api/documents";
import { uploadDocument } from "../api/upload";

export type UploadStatus =
  | "needs-decision"
  | "uploading"
  | "processing"
  | "error";

export type UploadItem = {
  id: string;
  file: File;
  status: UploadStatus;
  /** 0..1 while uploading. */
  progress: number;
  error?: string;
  /** An existing document with the same name: maybe a new version of it. */
  match?: { id: string; title: string };
  /** Set when uploading as a new version of this document. */
  targetDocumentId?: string;
};

// How long a finished upload stays in the queue before it disappears (the
// document itself is already in the library by then).
const DONE_LINGER_MS = 1500;

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function validate(file: File): string | null {
  const ext = extensionOf(file.name);
  if (ext === ".doc") {
    return "Old .doc files aren't supported. Save it as .docx in Word.";
  }
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) {
    return "Only PDF, Word (.docx) and text (.txt) files are supported.";
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `Larger than the ${MAX_UPLOAD_MB} MB limit.`;
  }
  if (file.size === 0) return "This file is empty.";
  return null;
}

export function useUploadQueue(
  options: {
    /** Called with each document once its upload is accepted. */
    onUploaded?: (document: LibraryDocument) => void;
  } = {},
) {
  // A ref, so the callback can change without restarting uploads.
  const onUploaded = useRef(options.onUploaded);
  useEffect(() => {
    onUploaded.current = options.onUploaded;
  });
  const { mutate } = useSWRConfig();
  const [items, setItems] = useState<UploadItem[]>([]);
  const counter = useRef(0);

  const patch = useCallback((id: string, update: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...update } : item)),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const start = useCallback(
    async (id: string, file: File, targetDocumentId?: string) => {
      patch(id, { status: "uploading", progress: 0, targetDocumentId });
      try {
        const document = await uploadDocument({
          file,
          documentId: targetDocumentId,
          onProgress: (progress) => patch(id, { progress }),
        });
        patch(id, { status: "processing", progress: 1 });
        onUploaded.current?.(document);
        await mutate(DOCUMENTS_KEY);
        setTimeout(() => remove(id), DONE_LINGER_MS);
      } catch (err) {
        patch(id, {
          status: "error",
          error: err instanceof Error ? err.message : "Upload failed.",
        });
      }
    },
    [mutate, patch, remove],
  );

  /** Adds files dropped or picked by the user. */
  const addFiles = useCallback(
    (files: File[], library: LibraryDocument[]) => {
      for (const file of files) {
        const id = `upload-${++counter.current}`;
        const error = validate(file);
        if (error) {
          setItems((current) => [
            ...current,
            { id, file, status: "error", progress: 0, error },
          ]);
          continue;
        }

        const title = titleFromFileName(file.name).toLowerCase();
        const existing = library.find((d) => d.title.toLowerCase() === title);
        if (existing) {
          setItems((current) => [
            ...current,
            {
              id,
              file,
              status: "needs-decision",
              progress: 0,
              match: { id: existing.id, title: existing.title },
            },
          ]);
          continue;
        }

        setItems((current) => [
          ...current,
          { id, file, status: "uploading", progress: 0 },
        ]);
        void start(id, file);
      }
    },
    [start],
  );

  /** Uploads a file directly as a new version of a known document. */
  const addVersion = useCallback(
    (file: File, documentId: string) => {
      const id = `upload-${++counter.current}`;
      const error = validate(file);
      setItems((current) => [
        ...current,
        {
          id,
          file,
          status: error ? "error" : "uploading",
          progress: 0,
          error: error ?? undefined,
        },
      ]);
      if (!error) void start(id, file, documentId);
    },
    [start],
  );

  const decide = useCallback(
    (id: string, choice: "new-version" | "new-document") => {
      const item = items.find((i) => i.id === id);
      if (!item) return;
      void start(
        id,
        item.file,
        choice === "new-version" ? item.match?.id : undefined,
      );
    },
    [items, start],
  );

  return { items, addFiles, addVersion, decide, dismiss: remove };
}
