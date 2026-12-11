import type { ReactNode } from "react";
import { locatePhrases } from "@/lib/text/locate-quote";

/**
 * Renders `text` with each of `phrases` highlighted (case- and
 * whitespace-insensitive). With `fallbackToLine`, a phrase that only matches
 * approximately highlights its best-matching line instead.
 */
export function HighlightedText({
  text,
  phrases,
  fallbackToLine = false,
  markClassName = "rounded-sm bg-amber-200/70 px-0.5 text-zinc-900 dark:bg-amber-400/25 dark:text-amber-100",
}: {
  text: string;
  phrases: string[];
  fallbackToLine?: boolean;
  markClassName?: string;
}) {
  const ranges = locatePhrases(text, phrases, { fallbackToLine });
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start < cursor) continue;
    parts.push(text.slice(cursor, start));
    parts.push(
      <mark key={start} data-quote-highlight className={markClassName}>
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  parts.push(text.slice(cursor));
  return <>{parts}</>;
}
