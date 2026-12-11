/**
 * Helpers for the Markdown table rows (`| a | b |`) that the parsers emit.
 *
 * Shared by the PDF parser (which decides where tables start and whether a
 * table continues from the previous page) and the chunker (which re-attaches
 * a table's header row to chunks that start mid-table). Both must reach the
 * same answer, so the rules live here, once.
 */

/** A table's header row (plus its separator row, when it has one). */
export type TableHeader = { lines: string[]; columns: number };

const SEPARATOR = /^\|(\s*:?-+:?\s*\|)+\s*$/;

export function isTableRow(line: string): boolean {
  return line.trimStart().startsWith("|");
}

export function isSeparatorRow(line: string): boolean {
  return SEPARATOR.test(line.trim());
}

/** Number of cells in a row. Escaped pipes (`\|`) are cell content. */
export function cellCount(row: string): number {
  const inner = row.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return inner.split(/(?<!\\)\|/).length;
}

/** The GFM separator row that marks `row` as a table's header. */
export function separatorFor(row: string): string {
  return `|${" --- |".repeat(cellCount(row))}`;
}

function sameRow(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  return norm(a) === norm(b);
}

/**
 * True when a page that starts with `firstRow` is the continuation of the
 * table that ran to the bottom of the previous page: similar column count,
 * and not simply the same header printed again.
 */
export function continuesTable(
  firstRow: string,
  open: TableHeader | null,
): open is TableHeader {
  if (!open || !isTableRow(firstRow)) return false;
  if (sameRow(firstRow, open.lines[0])) return false;
  return Math.abs(cellCount(firstRow) - open.columns) <= 1;
}
