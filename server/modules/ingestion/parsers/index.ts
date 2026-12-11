import type { FileType } from "../../../db/schema";
import { parseDocx } from "./docx.parser";
import { parsePdf } from "./pdf.parser";
import { parseText } from "./text.parser";
import type { ParsedDocument } from "./parser.types";

const parsers: Record<FileType, (data: Buffer) => Promise<ParsedDocument>> = {
  pdf: parsePdf,
  docx: parseDocx,
  txt: parseText,
};

export function parseDocument(
  fileType: FileType,
  data: Buffer,
): Promise<ParsedDocument> {
  return parsers[fileType](data);
}

export { IngestionError } from "./parser.types";
export type { ParsedDocument, ParsedSection } from "./parser.types";
