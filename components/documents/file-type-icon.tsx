import { FileText, FileType2, type LucideIcon } from "lucide-react";
import type { FileType } from "@/lib/api/documents";

const styles: Record<FileType, { icon: LucideIcon; className: string; label: string }> = {
  pdf: { icon: FileText, className: "bg-red-50 text-red-600 ring-red-100", label: "PDF" },
  docx: { icon: FileType2, className: "bg-blue-50 text-blue-600 ring-blue-100", label: "DOCX" },
  txt: { icon: FileText, className: "bg-zinc-100 text-zinc-600 ring-zinc-200", label: "TXT" },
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
