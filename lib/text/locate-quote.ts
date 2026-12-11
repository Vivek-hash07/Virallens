export type TextRange = [start: number, end: number];

function tokens(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9$%.,]+/).filter((t) => t.length > 1);
}

/**
 * Finds `phrase` in `text`, ignoring case and whitespace differences.
 * Returns the range in the ORIGINAL text, or null.
 */
export function findExact(text: string, phrase: string): TextRange | null {
  const map: number[] = [];
  let normalized = "";
  let lastWasSpace = false;
  for (let i = 0; i < text.length; i++) {
    const isSpace = /\s/.test(text[i]);
    if (isSpace && lastWasSpace) continue;
    normalized += isSpace ? " " : text[i].toLowerCase();
    map.push(i);
    lastWasSpace = isSpace;
  }
  const needle = phrase.replace(/…/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (needle.length < 4) return null;
  const at = normalized.indexOf(needle);
  if (at === -1) return null;
  return [map[at], map[at + needle.length - 1] + 1];
}

/**
 * Fallback for quotes that match only approximately (citation checks allow
 * small differences): the line sharing the most words with the phrase, if
 * it shares at least half of them.
 */
export function findBestLine(text: string, phrase: string): TextRange | null {
  const wanted = new Set(tokens(phrase));
  if (wanted.size === 0) return null;
  let best: TextRange | null = null;
  let bestScore = 0;
  let offset = 0;
  for (const line of text.split("\n")) {
    const lineTokens = new Set(tokens(line));
    let shared = 0;
    for (const t of wanted) if (lineTokens.has(t)) shared++;
    const score = shared / wanted.size;
    if (score > bestScore && line.trim()) {
      bestScore = score;
      best = [offset, offset + line.length];
    }
    offset += line.length + 1;
  }
  return bestScore >= 0.5 ? best : null;
}

/** Ranges for every phrase found (exact first, else best line if allowed), sorted. */
export function locatePhrases(
  text: string,
  phrases: string[],
  { fallbackToLine = false } = {},
): TextRange[] {
  const ranges: TextRange[] = [];
  for (const phrase of phrases) {
    const range = findExact(text, phrase) ?? (fallbackToLine ? findBestLine(text, phrase) : null);
    if (range) ranges.push(range);
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}
