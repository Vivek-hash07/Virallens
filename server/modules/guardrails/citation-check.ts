import type { MessageCitation } from "../../db/schema";
import type { SourceRecord } from "../answering/answering.types";
import { maskPii } from "./pii.rules";

/**
 * Deterministic citation checks (output guardrail, step 1):
 *  - the cited passage must be one actually retrieved in this run
 *  - the quote must appear in that passage (after normalizing whitespace,
 *    case, table pipes and punctuation variants)
 *  - [S#] markers in the text are renumbered to [1], [2], … in reading order.
 *    Markers that point at unverified sources are removed.
 */

type DraftCitation = { sourceId: string; quote: string };

const MARKER = /\[\s*(S\d+(?:\s*,\s*S\d+)*)\s*\]/g;
const MAX_DRAFT_CITATIONS = 20;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[|*_`#>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9$%.,'-]+/)
    .map((t) => t.replace(/^[.,'-]+|[.,'-]+$/g, ""))
    .filter((t) => t.length > 1);
}

/** True if the quote is (almost) verbatim in the source text. */
export function quoteMatches(quote: string, sourceText: string): boolean {
  const q = normalize(quote);
  if (q.length < 4) return false;
  const text = normalize(sourceText);
  if (text.includes(q)) return true;

  // Tolerate small differences (e.g. dropped punctuation, a reflowed table
  // row): almost every quote token must appear in the passage.
  const quoteTokens = tokens(quote);
  if (quoteTokens.length < 4) return false;
  const sourceTokens = new Set(tokens(sourceText));
  const found = quoteTokens.filter((t) => sourceTokens.has(t)).length;
  return found / quoteTokens.length >= 0.9;
}

export type CitationCheckResult = {
  /** Answer text with markers renumbered to [1], [2], … */
  content: string;
  citations: MessageCitation[];
  /** The full passage behind each [n], for the groundedness judge. */
  cited: Array<{ ref: number; source: SourceRecord }>;
  dropped: number;
};

export function checkCitations(
  answer: string,
  draftCitations: DraftCitation[],
  sources: Map<string, SourceRecord>,
): CitationCheckResult {
  // 1. Keep only citations whose quote really is in a retrieved passage.
  //    Several verified quotes from one passage are merged into its excerpt.
  const verifiedQuote = new Map<string, string[]>();
  // The model is asked for at most 12, but the schema doesn't enforce it.
  // Extra citations are dropped (and counted) rather than rejecting the answer.
  let dropped = Math.max(0, draftCitations.length - MAX_DRAFT_CITATIONS);
  for (const citation of draftCitations.slice(0, MAX_DRAFT_CITATIONS)) {
    const sourceId = citation.sourceId.trim().toUpperCase();
    const source = sources.get(sourceId);
    if (!source || !quoteMatches(citation.quote, source.text)) {
      dropped++;
      continue;
    }
    const quotes = verifiedQuote.get(sourceId) ?? [];
    // Cap what is shown. A citation should point at the evidence, not reprint the page.
    const quote = truncateQuote(citation.quote.trim());
    if (!quotes.some((q) => q.includes(quote) || quote.includes(q))) quotes.push(quote);
    verifiedQuote.set(sourceId, quotes);
  }

  // 2. Renumber markers in reading order and drop unverified ones.
  const refBySource = new Map<string, number>();
  let content = answer.replace(MARKER, (_match, group: string) => {
    const refs = group
      .split(",")
      .map((id) => id.trim().toUpperCase())
      .filter((id) => verifiedQuote.has(id))
      .map((id) => {
        if (!refBySource.has(id)) refBySource.set(id, refBySource.size + 1);
        return refBySource.get(id)!;
      });
    return [...new Set(refs)].map((n) => `[${n}]`).join("");
  });

  // 3. Verified citations the text never referenced: append them at the end,
  //    so every source shown is also linked from the answer.
  const unreferenced = [...verifiedQuote.keys()].filter((id) => !refBySource.has(id));
  if (unreferenced.length > 0) {
    for (const id of unreferenced) refBySource.set(id, refBySource.size + 1);
    content = `${content.trimEnd()} ${unreferenced.map((id) => `[${refBySource.get(id)}]`).join("")}`;
  }

  content = content.replace(/[ \t]+([.,;:])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();

  const ordered = [...refBySource.entries()].sort((a, b) => a[1] - b[1]);
  const cited = ordered.map(([sourceId, ref]) => ({ ref, source: sources.get(sourceId)! }));
  const citations: MessageCitation[] = ordered.map(([sourceId, ref]) => {
      const source = sources.get(sourceId)!;
      return {
        ref,
        documentId: source.documentId,
        versionId: source.versionId,
        documentTitle: source.documentTitle,
        page: source.page,
        heading: source.heading,
        excerpt: maskPii(verifiedQuote.get(sourceId)!.slice(0, 3).join(" … ")),
        context: contextAround(source.text, verifiedQuote.get(sourceId)![0]),
        fileName: source.fileName,
      };
    });

  return { content, citations, cited, dropped };
}

const MAX_QUOTE_CHARS = 280;
const CONTEXT_CHARS = 450;

/**
 * Up to ~900 characters of the passage centred on the quote, cut at line or
 * word boundaries. The source text is already PII-masked.
 */
function contextAround(text: string, quote: string): string {
  if (text.length <= CONTEXT_CHARS * 2) return text.trim();

  const probe = quote.replace(/…$/, "").slice(0, 40).toLowerCase();
  const at = Math.max(0, text.toLowerCase().indexOf(probe));
  let start = Math.max(0, at - CONTEXT_CHARS);
  let end = Math.min(text.length, at + probe.length + CONTEXT_CHARS);

  // Prefer whole lines (table rows), else whole words.
  const lineStart = text.lastIndexOf("\n", at);
  if (lineStart > start) start = lineStart + 1;
  else if (start > 0) start = text.indexOf(" ", start) + 1;
  const lineEnd = text.indexOf("\n", at + probe.length);
  if (lineEnd !== -1 && lineEnd < end) {
    const nextBreak = text.lastIndexOf("\n", end);
    end = nextBreak > lineEnd ? nextBreak : end;
  } else if (end < text.length) {
    end = text.lastIndexOf(" ", end);
  }

  return `${start > 0 ? "… " : ""}${text.slice(start, end).trim()}${end < text.length ? " …" : ""}`;
}

function truncateQuote(quote: string): string {
  if (quote.length <= MAX_QUOTE_CHARS) return quote;
  const cut = quote.slice(0, MAX_QUOTE_CHARS);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), MAX_QUOTE_CHARS - 40))}…`;
}

/** Removes [S#] markers, for answers that won't show citations. */
export function stripMarkers(text: string): string {
  return text.replace(MARKER, "").replace(/[ \t]+([.,;:])/g, "$1").trim();
}
