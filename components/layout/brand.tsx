import { FileSearch } from "lucide-react";

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30">
        <FileSearch className="size-4" />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">ViralLens Docs</div>
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Answers with sources</div>
      </div>
    </div>
  );
}
