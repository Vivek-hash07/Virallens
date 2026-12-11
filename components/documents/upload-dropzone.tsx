"use client";

import { UploadCloud } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_MB } from "@/lib/api/documents";

export function UploadDropzone({
  onFiles,
  compact = false,
}: {
  onFiles: (files: File[]) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // dragenter/dragleave fire for every child element. Count them, so the
  // highlight doesn't flicker.
  const depth = useRef(0);

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onFiles(files);
  }

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        depth.current += 1;
        setDragging(true);
      }}
      onDragLeave={() => {
        depth.current -= 1;
        if (depth.current <= 0) setDragging(false);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label="Upload documents"
      className={`group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
        compact ? "px-6 py-6" : "px-6 py-10"
      } ${
        dragging
          ? "scale-[1.01] border-indigo-400 bg-indigo-50/80 dark:bg-indigo-500/10"
          : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:bg-indigo-50/30 dark:hover:bg-indigo-500/10"
      }`}
    >
      <div
        className={`grid size-12 place-items-center rounded-2xl transition-colors ${
          dragging
            ? "bg-indigo-600 text-white"
            : "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-500/20"
        }`}
      >
        <UploadCloud className="size-6" />
      </div>
      <p className="mt-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {dragging ? (
          "Drop to upload"
        ) : (
          <>
            Drag & drop files here, or{" "}
            <span className="text-indigo-600 dark:text-indigo-400 underline-offset-4 group-hover:underline">
              browse
            </span>
          </>
        )}
      </p>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        PDF, Word (.docx) or text files · up to {MAX_UPLOAD_MB} MB each
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_EXTENSIONS.join(",")}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
