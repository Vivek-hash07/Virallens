import { IngestionError, type ParsedDocument } from "./parser.types";

/** Plain text. Decoded as UTF-8, falling back to Latin-1 for legacy files. */
export async function parseText(data: Buffer): Promise<ParsedDocument> {
  let text = data.toString("utf8");

  // Many U+FFFD replacement chars mean it wasn't UTF-8 (e.g. Windows-1252).
  const replacements = text.match(/�/g)?.length ?? 0;
  if (replacements > Math.max(3, text.length * 0.01)) {
    text = data.toString("latin1");
  }

  text = text
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (text.length === 0) {
    throw new IngestionError("This file is empty.");
  }

  return {
    sections: [{ text, page: null }],
    pageCount: null,
    markdown: false,
  };
}
