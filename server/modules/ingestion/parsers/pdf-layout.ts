import type { StructuredTextItem } from "unpdf";

/**
 * Rebuilds readable lines from the positioned text items of one PDF page.
 *
 * A plain text dump loses structure: table cells run together, two-column
 * pages interleave their columns line by line, and headings look like body
 * text. Here we:
 *  - group items into lines by their y position,
 *  - detect two-column layouts and read the left column before the right,
 *  - split a line into cells wherever there's a wide horizontal gap. Lines
 *    with two or more cells become Markdown table rows (`| a | b | c |`), so
 *    a table row stays one line with its values in order,
 *  - mark lines set clearly larger than the body text as Markdown headings,
 *    so chunks know which section they belong to.
 */

export type TextItem = Pick<
  StructuredTextItem,
  "str" | "x" | "y" | "width" | "height" | "fontSize"
>;

type Line = { y: number; fontSize: number; items: TextItem[] };
type Cell = { text: string; x0: number; x1: number };

// Gaps wider than this many font-sizes between two items on one line are
// treated as column boundaries (table cells), not word spaces.
const COLUMN_GAP_EM = 1.2;
const WORD_GAP_EM = 0.12;
// A vertical gap this many font-sizes tall starts a new paragraph.
const PARAGRAPH_GAP_EM = 1.9;
const MAX_HEADING_CHARS = 120;

function sizeOf(item: TextItem): number {
  return item.fontSize || item.height || 10;
}

/** The font size most of the document's text is set in (by characters). */
export function bodyFontSize(pages: TextItem[][]): number {
  const chars = new Map<number, number>();
  for (const page of pages) {
    for (const item of page) {
      const count = item.str.trim().length;
      if (count === 0) continue;
      const size = Math.round(sizeOf(item) * 2) / 2;
      chars.set(size, (chars.get(size) ?? 0) + count);
    }
  }
  let body = 10;
  let most = 0;
  for (const [size, count] of chars) {
    if (count > most) {
      most = count;
      body = size;
    }
  }
  return body;
}

/** One page's text as lines (table rows, headings and paragraphs). */
export function layoutPage(rawItems: TextItem[], bodySize: number): string[] {
  const items = rawItems.filter((item) => item.str.trim().length > 0);
  if (items.length === 0) return [];

  const lines = groupLines(items);
  const split = findColumnSplit(lines);
  return render(split === null ? lines : readColumns(lines, split), bodySize);
}

function groupLines(items: TextItem[]): Line[] {
  // PDF y grows upwards, so sort top-to-bottom, then left-to-right.
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: Line[] = [];
  for (const item of sorted) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - item.y) <= Math.max(2, sizeOf(item) * 0.4)) {
      line.items.push(item);
    } else {
      lines.push({ y: item.y, fontSize: 0, items: [item] });
    }
  }

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    line.fontSize = dominantSize(line.items);
  }
  return lines;
}

/** The font size most of a line's characters use. */
function dominantSize(items: TextItem[]): number {
  const chars = new Map<number, number>();
  for (const item of items) {
    const size = sizeOf(item);
    chars.set(size, (chars.get(size) ?? 0) + item.str.trim().length);
  }
  return [...chars.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function splitIntoCells(line: Line): Cell[] {
  const cells: Cell[] = [];
  let current: Cell | undefined;
  let prev: TextItem | undefined;

  for (const item of line.items) {
    if (current && prev) {
      const gap = item.x - (prev.x + prev.width);
      if (gap > line.fontSize * COLUMN_GAP_EM) {
        cells.push(current);
        current = undefined;
      } else if (
        gap > line.fontSize * WORD_GAP_EM &&
        !current.text.endsWith(" ") &&
        !item.str.startsWith(" ")
      ) {
        current.text += " ";
      }
    }
    if (!current) current = { text: "", x0: item.x, x1: item.x };
    current.text += item.str;
    current.x1 = Math.max(current.x1, item.x + item.width);
    prev = item;
  }
  if (current) cells.push(current);

  return cells
    .map((cell) => ({ ...cell, text: cell.text.replace(/\s+/g, " ").trim() }))
    .filter((cell) => cell.text.length > 0);
}

/** A run of prose (not a number or a short label), as in a text column. */
function isProse(cell: Cell): boolean {
  const words = cell.text.split(" ").length;
  const letters = cell.text.replace(/[^\p{L}]/gu, "").length;
  return words >= 5 && letters / cell.text.length >= 0.6;
}

/**
 * Detects a two-column page: many lines that are two runs of prose whose
 * right-hand run starts at the same x, near the middle of the page. Returns
 * that x, or null for a single-column page.
 *
 * A table with two prose columns could look the same. It needs long text in
 * both cells of most rows to trigger, which tables rarely have.
 */
function findColumnSplit(lines: Line[]): number | null {
  if (lines.length < 8) return null;

  const all = lines.flatMap((line) => line.items);
  const left = Math.min(...all.map((item) => item.x));
  const right = Math.max(...all.map((item) => item.x + item.width));
  const width = right - left;
  if (width <= 0) return null;

  const starts: number[] = [];
  for (const line of lines) {
    const cells = splitIntoCells(line);
    if (cells.length === 2 && cells.every(isProse)) starts.push(cells[1].x0);
  }
  if (starts.length < 5 || starts.length < lines.length * 0.3) return null;

  starts.sort((a, b) => a - b);
  const median = starts[starts.length >> 1];
  if (median < left + width * 0.3 || median > left + width * 0.7) return null;

  const aligned = starts.filter((x) => Math.abs(x - median) <= width * 0.04);
  if (aligned.length < starts.length * 0.7) return null;
  return Math.min(...aligned) - 1;
}

/**
 * Reorders a two-column page into reading order. Lines that cross the
 * gutter (titles, full-width paragraphs, tables of three or more cells)
 * stay where they are and end the column block above them.
 */
function readColumns(lines: Line[], split: number): Line[] {
  const ordered: Line[] = [];
  let leftColumn: Line[] = [];
  let rightColumn: Line[] = [];
  const flush = () => {
    ordered.push(...leftColumn, ...rightColumn);
    leftColumn = [];
    rightColumn = [];
  };

  for (const line of lines) {
    const crossesGutter =
      line.items.some((item) => item.x < split && item.x + item.width > split + 1) ||
      splitIntoCells(line).length >= 3;
    if (crossesGutter) {
      flush();
      ordered.push(line);
      continue;
    }
    const leftItems = line.items.filter((item) => item.x < split);
    const rightItems = line.items.filter((item) => item.x >= split);
    if (leftItems.length > 0) leftColumn.push({ ...line, items: leftItems });
    if (rightItems.length > 0) rightColumn.push({ ...line, items: rightItems });
  }
  flush();
  return ordered;
}

/** 1–3 for a line set clearly larger than body text, otherwise 0. */
function headingLevel(text: string, size: number, bodySize: number): number {
  if (text.length > MAX_HEADING_CHARS || !/\p{L}{2}/u.test(text)) return 0;
  // Sentences that happen to be in a larger font are not headings.
  if (/[.,;]$/.test(text)) return 0;
  const ratio = size / bodySize;
  if (ratio < 1.15 || size - bodySize < 1) return 0;
  return ratio >= 1.6 ? 1 : ratio >= 1.3 ? 2 : 3;
}

function tableRow(cells: Cell[]): string {
  return `| ${cells.map((cell) => cell.text.replace(/\|/g, "\\|")).join(" | ")} |`;
}

function render(lines: Line[], bodySize: number): string[] {
  const output: string[] = [];
  let previous: { line: Line; table: boolean; heading: number } | undefined;

  for (const line of lines) {
    const cells = splitIntoCells(line);
    if (cells.length === 0) continue;
    const table = cells.length > 1;
    const heading = table ? 0 : headingLevel(cells[0].text, line.fontSize, bodySize);

    if (previous) {
      const gap = previous.line.y - line.y;
      // A jump back up the page is the start of the next column.
      const newColumn = gap < -previous.line.fontSize;
      // Padded table rows sit far apart. Keep a table's rows together.
      const paragraph =
        gap > previous.line.fontSize * PARAGRAPH_GAP_EM && !(table && previous.table);
      const wrappedHeading =
        heading > 0 &&
        heading === previous.heading &&
        gap > 0 &&
        gap <= previous.line.fontSize * 1.6;

      if (wrappedHeading) {
        output[output.length - 1] += ` ${cells[0].text}`;
        previous = { line, table, heading };
        continue;
      }
      if (newColumn || paragraph || heading > 0) output.push("");
    }

    if (table) {
      output.push(tableRow(cells));
    } else if (heading > 0) {
      output.push(`${"#".repeat(heading)} ${cells[0].text}`);
    } else {
      // Body text that happens to start with "#" must not read as a heading.
      output.push(cells[0].text.replace(/^(#{1,6}\s)/, "\\$1"));
    }
    previous = { line, table, heading };
  }

  // Collapse runs of blank lines.
  return output.filter((line, i) => line !== "" || (i > 0 && output[i - 1] !== ""));
}
