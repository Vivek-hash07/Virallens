import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { ParsedDocument } from "./parsers";

export type Chunk = {
  chunkIndex: number;
  /** Text shown to the user as a citation excerpt and given to the LLM. */
  text: string;
  /**
   * Text that gets embedded: `text` plus a short header (document title,
   * section, page). A chunk like "| Q3 | 1,240 |" means little on its own,
   * and the header puts it back in context for retrieval.
   */
  embedText: string;
  page: number | null;
  heading: string | null;
};

const CHUNK_SIZE = 1500;
const CHUNK_OVERLAP = 200;
// Drops fragments like a lone "Page 3" footer.
const MIN_CHUNK_CHARS = 25;

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const TABLE_SEPARATOR = /^\|(\s*:?-+:?\s*\|)+\s*$/;

export async function chunkDocument(
  parsed: ParsedDocument,
  documentTitle: string,
): Promise<Chunk[]> {
  const splitter = parsed.markdown
    ? RecursiveCharacterTextSplitter.fromLanguage("markdown", {
        chunkSize: CHUNK_SIZE,
        chunkOverlap: CHUNK_OVERLAP,
      })
    : new RecursiveCharacterTextSplitter({
        chunkSize: CHUNK_SIZE,
        chunkOverlap: CHUNK_OVERLAP,
      });

  const chunks: Chunk[] = [];
  // Carried across sections, so a PDF page with no heading inherits the
  // last heading from an earlier page.
  let carriedHeading: string | null = null;

  for (const section of parsed.sections) {
    const source = new SourceText(section.text);
    const pieces = await splitter.splitText(section.text);

    let searchFrom = 0;
    for (const piece of pieces) {
      const offset = source.locate(piece, searchFrom);
      searchFrom = offset + 1;

      const heading = source.headingAt(offset) ?? carriedHeading;
      const text = source.withTableHeader(piece, offset).trim();
      if (text.replace(/\s/g, "").length < MIN_CHUNK_CHARS) continue;

      chunks.push({
        chunkIndex: chunks.length,
        text,
        embedText: buildEmbedText(documentTitle, heading, section.page, text),
        page: section.page,
        heading,
      });
    }

    carriedHeading = source.lastHeading() ?? carriedHeading;
  }

  return chunks;
}

function buildEmbedText(
  title: string,
  heading: string | null,
  page: number | null,
  text: string,
): string {
  const location = [heading, page ? `page ${page}` : null]
    .filter(Boolean)
    .join(", ");
  return `${title}${location ? ` (${location})` : ""}\n\n${text}`;
}

/** Line-level view of one section's text, for locating chunks in it. */
class SourceText {
  private readonly lines: string[];
  private readonly lineStarts: number[];

  constructor(private readonly text: string) {
    this.lines = text.split("\n");
    this.lineStarts = [];
    let position = 0;
    for (const line of this.lines) {
      this.lineStarts.push(position);
      position += line.length + 1;
    }
  }

  /** Best-effort character offset of a chunk in the source. */
  locate(piece: string, from: number): number {
    const probe = piece.slice(0, 60);
    const found = this.text.indexOf(probe, Math.max(0, from - CHUNK_OVERLAP));
    return found >= 0 ? found : from;
  }

  private lineIndexAt(offset: number): number {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this.lineStarts[mid] <= offset) low = mid;
      else high = mid - 1;
    }
    return low;
  }

  /** Nearest Markdown heading at or above `offset`. */
  headingAt(offset: number): string | null {
    for (let i = this.lineIndexAt(offset); i >= 0; i--) {
      const match = HEADING.exec(this.lines[i]);
      if (match) return match[2];
    }
    return null;
  }

  lastHeading(): string | null {
    return this.headingAt(this.text.length);
  }

  /**
   * If the chunk starts partway through a Markdown table, prepend that
   * table's header row (and separator), so the rows keep their column names.
   */
  withTableHeader(piece: string, offset: number): string {
    if (!piece.trimStart().startsWith("|")) return piece;

    const startLine = this.lineIndexAt(offset);
    let first = startLine;
    while (first > 0 && this.lines[first - 1].startsWith("|")) first--;
    if (first === startLine) return piece; // the chunk already starts at the header

    const header = [this.lines[first]];
    if (TABLE_SEPARATOR.test(this.lines[first + 1] ?? "")) {
      header.push(this.lines[first + 1]);
    }
    if (piece.trimStart().startsWith(header[0])) return piece;
    return `${header.join("\n")}\n${piece.trimStart()}`;
  }
}
