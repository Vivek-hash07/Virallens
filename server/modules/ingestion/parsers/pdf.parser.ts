import { extractTextItems, getDocumentProxy } from "unpdf";
import { IngestionError, type ParsedDocument } from "./parser.types";

type TextItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

type Line = { y: number; fontSize: number; items: TextItem[] };

// Gaps wider than this many font-sizes between two items on one line are
// treated as column boundaries (table cells), not word spaces.
const COLUMN_GAP_EM = 1.2;
const WORD_GAP_EM = 0.12;
// Below this many characters per page on average, we assume a scanned PDF.
const MIN_CHARS_PER_PAGE = 20;

/**
 * Layout-aware PDF text extraction.
 *
 * A plain text dump loses table structure: cells run together and rows
 * blur. Instead we rebuild lines from each text item's position, and split a
 * line into cells wherever there's a wide horizontal gap. Lines with two or
 * more cells are emitted as Markdown table rows (`| a | b | c |`), so a
 * table row stays one row of text with its values in order. That's what
 * lets retrieval and the LLM read "Q3 | 1,240 | 12%" correctly.
 */
export async function parsePdf(data: Buffer): Promise<ParsedDocument> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(data));
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/password/i.test(message)) {
      throw new IngestionError(
        "This PDF is password-protected. Remove the password and upload it again.",
      );
    }
    throw new IngestionError("This file isn't a readable PDF.");
  }

  const { totalPages, items } = await extractTextItems(pdf);

  const sections = items.map((pageItems, index) => ({
    page: index + 1,
    text: layoutPage(pageItems as TextItem[]),
  }));

  const totalChars = sections.reduce((sum, s) => sum + s.text.length, 0);
  if (totalChars < MIN_CHARS_PER_PAGE * Math.max(totalPages, 1)) {
    throw new IngestionError(
      "This PDF has no selectable text. It looks like a scan or images of text. Scanned documents aren't supported yet.",
    );
  }

  return {
    sections: sections.filter((s) => s.text.trim().length > 0),
    pageCount: totalPages,
    markdown: true,
  };
}

function layoutPage(rawItems: TextItem[]): string {
  const items = rawItems.filter((item) => item.str.trim().length > 0);
  if (items.length === 0) return "";

  // PDF y grows upwards, so sort top-to-bottom, then left-to-right.
  items.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: Line[] = [];
  for (const item of items) {
    const fontSize = item.fontSize || item.height || 10;
    const line = lines.at(-1);
    if (line && Math.abs(line.y - item.y) <= Math.max(2, fontSize * 0.4)) {
      line.items.push(item);
    } else {
      lines.push({ y: item.y, fontSize, items: [item] });
    }
  }

  const output: string[] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    const cells = splitIntoCells(line);

    // Larger vertical gaps start a new paragraph.
    if (previous && previous.y - line.y > previous.fontSize * 1.9) {
      output.push("");
    }

    output.push(
      cells.length > 1
        ? `| ${cells.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`
        : cells[0],
    );
    previous = line;
  }

  return output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitIntoCells(line: Line): string[] {
  const cells: string[] = [];
  let current = "";
  let prev: TextItem | undefined;

  for (const item of line.items) {
    if (prev) {
      const gap = item.x - (prev.x + prev.width);
      const em = line.fontSize;
      if (gap > em * COLUMN_GAP_EM) {
        cells.push(current.trim());
        current = "";
      } else if (
        gap > em * WORD_GAP_EM &&
        !current.endsWith(" ") &&
        !item.str.startsWith(" ")
      ) {
        current += " ";
      }
    }
    current += item.str;
    prev = item;
  }
  cells.push(current.trim());
  return cells.filter((cell) => cell.length > 0);
}
