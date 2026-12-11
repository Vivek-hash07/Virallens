import { Check, Loader2, Sparkles } from "lucide-react";
import type { AnswerStage } from "@/lib/api/chats";

const STEPS: { stage: AnswerStage; label: string }[] = [
  { stage: "checking", label: "Checking your question" },
  { stage: "searching", label: "Searching your documents" },
  { stage: "writing", label: "Writing the answer" },
  { stage: "verifying", label: "Verifying sources" },
];

/** Live progress while an answer is produced (driven by SSE status events). */
export function AnswerProgress({
  stage,
  query,
}: {
  stage: AnswerStage | null;
  query?: string;
}) {
  const current = stage ? STEPS.findIndex((s) => s.stage === stage) : 0;

  return (
    <div className="flex gap-3">
      <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
        <Sparkles className="size-4 animate-pulse" />
      </div>
      <ol className="space-y-1.5 pt-1.5">
        {STEPS.map((step, i) => {
          if (i > current) return null;
          const done = i < current;
          return (
            <li key={step.stage} className="animate-fade-in flex items-center gap-2 text-sm">
              {done ? (
                <Check className="size-3.5 text-emerald-500" />
              ) : (
                <Loader2 className="size-3.5 animate-spin text-indigo-500" />
              )}
              <span className={done ? "text-zinc-400 dark:text-zinc-500" : "text-zinc-700 dark:text-zinc-300"}>
                {step.label}
                {!done && step.stage === "searching" && query && (
                  <span className="text-zinc-400 dark:text-zinc-500"> for &ldquo;{query}&rdquo;</span>
                )}
                {!done && "…"}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
