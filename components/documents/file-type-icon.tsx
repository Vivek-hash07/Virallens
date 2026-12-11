import { FileText, FileType2, type LucideIcon } from "lucide-react";
import type { FileType } from "@/lib/api/documents";

const styles: Record<FileType, { icon: LucideIcon; className: string; label: string }> = {
  pdf: { icon: FileText, className: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 ring-red-100 dark:ring-red-500/30", label: "PDF" },
  docx: { icon: FileType2, className: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 ring-blue-100 dark:ring-blue-500/30", label: "DOCX" },
  txt: { icon: FileText, className: "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 ring-zinc-200 dark:ring-zinc-700", label: "TXT" },
};

export function fileTypeLabel(type: FileType): string {
  return styles[type].label;
}

export function FileTypeIcon({
  type,
  size = "md",
}: {
  type: FileType;
  size?: "sm" | "md";
}) {
  const { icon: Icon, className } = styles[type];
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-xl ring-1 ring-inset ${className} ${
        size === "sm" ? "size-8" : "size-11"
      }`}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
    </div>
  );
}
