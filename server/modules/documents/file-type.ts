import path from "node:path";
import type { FileType } from "../../db/schema";
import { badRequest } from "../../lib/http-error";

export const ACCEPTED_EXTENSIONS: Record<string, FileType> = {
  ".pdf": "pdf",
  ".docx": "docx",
  ".txt": "txt",
};

export const CANONICAL_MIME: Record<FileType, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

const UNSUPPORTED =
  "Unsupported file type. Upload a PDF (.pdf), Word document (.docx) or text file (.txt).";

/**
 * Works out the file type from the extension, then checks the file's first
 * bytes agree. The browser-supplied MIME type is ignored: it's unreliable,
 * and the client controls it.
 */
export function detectFileType(fileName: string, data: Buffer): FileType {
  const extension = path.extname(fileName).toLowerCase();
  if (extension === ".doc") {
    throw badRequest(
      "Old .doc files aren't supported. Open the file in Word and save it as .docx.",
      "unsupported_type",
    );
  }

  const type = ACCEPTED_EXTENSIONS[extension];
  if (!type) throw badRequest(UNSUPPORTED, "unsupported_type");

  const looksRight =
    type === "pdf"
      ? data.subarray(0, 1024).includes("%PDF-")
      : type === "docx"
        ? data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
        : !data.subarray(0, 8192).includes(0); // text has no NUL bytes

  if (!looksRight) {
    throw badRequest(
      `This file's contents don't match its ${extension} extension.`,
      "content_mismatch",
    );
  }
  return type;
}

/** "Q3 report.final.pdf" → "Q3 report.final" */
export function titleFromFileName(fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName)).trim();
  return (base || fileName).slice(0, 200);
}
