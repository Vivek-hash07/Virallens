import { Sparkles } from "lucide-react";

/**
 * Shown after an unanswered question. Answer generation (retrieval +
 * LangGraph) is the next module. Replace this with the streamed answer.
 */
export function PendingAnswerNote() {
  return (
    <div className="flex gap-3">
      <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-400">
        <Sparkles className="size-4" />
      </div>
      <div className="rounded-2xl rounded-tl-md border border-dashed border-zinc-300 bg-white px-4 py-2.5 text-sm text-zinc-500">
        Answers are coming in the next update. Your question has been saved.
      </div>
    </div>
  );
}
