import type { LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="grid size-10 place-items-center rounded-xl bg-zinc-100 text-zinc-600">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xl font-semibold tabular-nums text-zinc-900">
          {value}
        </div>
        <div className="truncate text-xs text-zinc-500">
          {label}
          {hint && <span className="text-zinc-400"> · {hint}</span>}
        </div>
      </div>
    </div>
  );
}
