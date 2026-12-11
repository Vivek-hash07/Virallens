"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const CITE_PREFIX = "#cite-";

/**
 * Renders an answer's Markdown. Citation markers like "[2]" become small
 * buttons that highlight the matching source card. Raw HTML in the model's
 * output is not rendered (react-markdown's default), which closes off
 * injected markup.
 */
export function MarkdownAnswer({
  content,
  onCite,
}: {
  content: string;
  onCite?: (ref: number) => void;
}) {
  // "[2]" → "[2](#cite-2)", but not existing links like "[text](url)".
  const linked = content.replace(/\[(\d{1,2})\](?!\()/g, `[$1](${CITE_PREFIX}$1)`);

  return (
    <div className="prose-answer text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith(CITE_PREFIX)) {
              const ref = Number(href.slice(CITE_PREFIX.length));
              return (
                <button
                  type="button"
                  onClick={() => onCite?.(ref)}
                  className="mx-0.5 inline-grid h-4.5 min-w-4.5 place-items-center rounded-md bg-indigo-100 dark:bg-indigo-500/20 px-1 align-text-top text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 transition-colors hover:bg-indigo-600 hover:text-white"
                  aria-label={`Source ${ref}`}
                >
                  {ref}
                </button>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
              >
                {children}
              </a>
            );
          },
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
          ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
          strong: ({ children }) => <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{children}</strong>,
          table: ({ children }) => (
            <div className="mb-3 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 px-3 py-2 font-semibold">{children}</th>
          ),
          td: ({ children }) => <td className="border-b border-zinc-100 dark:border-zinc-800 px-3 py-2">{children}</td>,
          code: ({ children }) => (
            <code className="rounded bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 font-mono text-xs">{children}</code>
          ),
        }}
      >
        {linked}
      </ReactMarkdown>
    </div>
  );
}
