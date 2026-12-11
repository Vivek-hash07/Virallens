import { isTableRow } from "./markdown-table";

/**
 * Removes running headers and footers ("ACME Annual Report 2025",
 * "Page 3 of 40", "Confidential") from a long PDF's pages.
 *
 * They repeat on every page, so they add noise to every chunk, and they sit
 * between the last row of a table on one page and its next row on the
 * following page, which hides that the table continues.
 *
 * A line counts as page furniture when the same text (digits ignored, so
 * page numbers match) appears near the top or bottom of at least half of the
 * pages. Table rows are never removed: a repeated table header is real
 * content, handled by the table logic.
 */

const EDGE_LINES = 3;
const MIN_PAGES = 4;

function key(line: string): string {
  return line.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
}

/** Indexes of the first and last few non-empty, non-table lines of a page. */
function edgeLines(lines: string[]): number[] {
  const content = lines
    .map((line, i) => ({ line, i }))
    .filter(({ line }) => line.trim() !== "");
  const edges = [...content.slice(0, EDGE_LINES), ...content.slice(-EDGE_LINES)];
  return [...new Set(edges.filter(({ line }) => !isTableRow(line)).map(({ i }) => i))];
}

export function removePageFurniture(pages: string[][]): string[][] {
  const pagesWithText = pages.filter((lines) => lines.some((l) => l.trim() !== ""));
  if (pagesWithText.length < MIN_PAGES) return pages;

  const pagesByKey = new Map<string, number>();
  for (const lines of pages) {
    const keys = new Set(edgeLines(lines).map((i) => key(lines[i])));
    for (const k of keys) pagesByKey.set(k, (pagesByKey.get(k) ?? 0) + 1);
  }

  const threshold = Math.max(3, Math.ceil(pagesWithText.length / 2));
  const furniture = new Set(
    [...pagesByKey].filter(([k, count]) => k !== "" && count >= threshold).map(([k]) => k),
  );
  if (furniture.size === 0) return pages;

  return pages.map((lines) => {
    const drop = new Set(edgeLines(lines).filter((i) => furniture.has(key(lines[i]))));
    const kept = lines.filter((_, i) => !drop.has(i));
    // Trim blank lines left at the edges.
    while (kept.length > 0 && kept[0].trim() === "") kept.shift();
    while (kept.length > 0 && kept.at(-1)!.trim() === "") kept.pop();
    return kept;
  });
}
