import { gfm } from "@joplin/turndown-plugin-gfm";
import mammoth from "mammoth";
import TurndownService from "turndown";
import { getLogger } from "../../../lib/logger";
import { IngestionError, type ParsedDocument } from "./parser.types";

/**
 * DOCX goes to HTML (mammoth), then to Markdown (turndown + GFM tables).
 * Going through HTML keeps headings and tables. mammoth's raw-text mode
 * flattens table cells into loose paragraphs. Word files have no fixed
 * pages, so citations point at the nearest heading instead.
 */
const turndown = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});
turndown.use(gfm);
// Images carry no text we can use.
turndown.remove(["img"]);

export async function parseDocx(data: Buffer): Promise<ParsedDocument> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml({ buffer: data });
    html = result.value;
    if (result.messages.length > 0) {
      getLogger("ingestion").debug(
        { warnings: result.messages.length },
        "mammoth reported conversion warnings",
      );
    }
  } catch {
    throw new IngestionError(
      "This file isn't a readable Word document (.docx). Older .doc files aren't supported. Save it as .docx and try again.",
    );
  }

  const markdown = promoteFirstRowToHeader(
    turndown.turndown(html).replace(/\n{3,}/g, "\n\n").trim(),
  );

  if (markdown.length === 0) {
    throw new IngestionError("This document doesn't contain any text.");
  }

  return {
    sections: [{ text: markdown, page: null }],
    pageCount: null,
    markdown: true,
  };
}

const EMPTY_HEADER = /^\|(\s*\|)+\s*$/;
const SEPARATOR = /^\|(\s*:?-+:?\s*\|)+\s*$/;

/**
 * Word tables rarely mark a header row, so turndown emits an empty one
 * (`|   |   |` over `| --- | --- |`). Promote the first data row to the
 * header, so every table reads "column names, then rows".
 */
function promoteFirstRowToHeader(markdown: string): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (
      EMPTY_HEADER.test(lines[i]) &&
      SEPARATOR.test(lines[i + 1] ?? "") &&
      (lines[i + 2] ?? "").startsWith("|")
    ) {
      out.push(lines[i + 2], lines[i + 1]);
      i += 2;
      continue;
    }
    out.push(lines[i]);
  }
  return out.join("\n");
}
