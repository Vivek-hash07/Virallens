/** One contiguous piece of extracted text with its location. */
export type ParsedSection = {
  text: string;
  /** 1-based page number for PDFs. Null for formats without pages. */
  page: number | null;
};

export type ParsedDocument = {
  sections: ParsedSection[];
  /** Pages for PDFs, null otherwise. */
  pageCount: number | null;
  /**
   * True when the text uses Markdown structure (headings, `| a | b |`
   * tables), so the chunker can use Markdown-aware separators.
   */
  markdown: boolean;
};

/**
 * A parsing failure we can explain to the user (shown in the UI). Anything
 * else is reported as a generic "couldn't process this file".
 */
export class IngestionError extends Error {
  constructor(public readonly userMessage: string) {
    super(userMessage);
    this.name = "IngestionError";
  }
}
