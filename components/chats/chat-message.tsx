import { FileText, Sparkles } from "lucide-react";
import type { ChatMessage as Message } from "@/lib/api/chats";

export function ChatMessage({ message }: { message: Message }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
        <Sparkles className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="text-sm leading-relaxed whitespace-pre-wrap text-zinc-800">
          {message.content}
        </div>
        {message.citations.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Sources
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {message.citations.map((c, i) => (
                <div
                  key={`${c.versionId}-${i}`}
                  className="rounded-xl border border-zinc-200 bg-white p-3"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900">
                    <FileText className="size-3.5 text-zinc-400" />
                    <span className="truncate">{c.documentTitle}</span>
                    {c.page && (
                      <span className="shrink-0 text-zinc-400">· p. {c.page}</span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-zinc-500">
                    {c.excerpt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
