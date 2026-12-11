import { extractTextItems, getDocumentProxy } from "unpdf";
import { IngestionError, type ParsedDocument } from "./parser.types";
import { bodyFontSize, layoutPage, type TextItem } from "./pdf-layout";
import { removePageFurniture } from "./pdf-page-furniture";
import { markTableHeaders } from "./pdf-tables";

// Below this many characters per page on average, we assume a scanned PDF.
const MIN_CHARS_PER_PAGE = 20;

/**
 * Layout-aware PDF text extraction, one section per page:
 *  1. each page's text items become lines: table rows, headings and
 *     paragraphs, with two-column pages put in reading order (pdf-layout),
 *  2. running headers and footers are removed (pdf-page-furniture),
 *  3. table rows become GFM tables, and a table continuing from the
 *     previous page is recognized as such (pdf-tables).
 *
 * The document reader re-parses originals with this same function, so the
 * text it shows matches the citation excerpts exactly.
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
  const pageItems = items as TextItem[][];

  const totalChars = pageItems
    .flat()
    .reduce((sum, item) => sum + item.str.trim().length, 0);
  if (totalChars < MIN_CHARS_PER_PAGE * Math.max(totalPages, 1)) {
    throw new IngestionError(
      "This PDF has no selectable text. It looks like a scan or images of text. Scanned documents aren't supported yet.",
    );
  }

  const bodySize = bodyFontSize(pageItems);
  const pages = markTableHeaders(
    removePageFurniture(pageItems.map((page) => layoutPage(page, bodySize))),
  );

  const sections = pages
    .map((lines, index) => ({ page: index + 1, text: lines.join("\n").trim() }))
    .filter((section) => section.text.length > 0);

  return { sections, pageCount: totalPages, markdown: true };
}
