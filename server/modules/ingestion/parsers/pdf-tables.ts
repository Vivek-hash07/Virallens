import {
  continuesTable,
  isTableRow,
  separatorFor,
  cellCount,
  type TableHeader,
} from "./markdown-table";

/**
 * Turns runs of `| a | b |` rows into proper GFM tables, across pages.
 *
 * - A table's first row gets a separator row (`| --- | --- |`) after it,
 *   which marks it as the header for the model and for Markdown tools.
 * - A table that runs off the bottom of a page usually continues at the top
 *   of the next one without repeating its header. Those rows get no
 *   separator: they are recognized as a continuation (see `continuesTable`),
 *   and the chunker re-attaches the original header to them.
 */
export function markTableHeaders(pages: string[][]): string[][] {
  // The table still open at the bottom of the previous page with text.
  let open: TableHeader | null = null;

  return pages.map((lines) => {
    const first = lines.findIndex((line) => line.trim() !== "");
    if (first === -1) return lines; // empty page: keep `open` as it is

    const output: string[] = [];
    let lastTable: TableHeader | null = null;
    let i = 0;
    while (i < lines.length) {
      if (!isTableRow(lines[i])) {
        output.push(lines[i]);
        i++;
        continue;
      }
      let end = i;
      while (end < lines.length && isTableRow(lines[end])) end++;
      const rows = lines.slice(i, end);

      if (i === first && continuesTable(rows[0], open)) {
        output.push(...rows);
        lastTable = open;
      } else {
        const header = rows.length >= 2 ? [rows[0], separatorFor(rows[0])] : [rows[0]];
        output.push(...header, ...rows.slice(1));
        lastTable = { lines: header, columns: cellCount(rows[0]) };
      }
      i = end;
    }

    const last = lines.findLastIndex((line) => line.trim() !== "");
    open = isTableRow(lines[last]) ? lastTable : null;
    return output;
  });
}
