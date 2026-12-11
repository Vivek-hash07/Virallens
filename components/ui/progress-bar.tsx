/**
 * `value` in 0..1. Leave it out for an indeterminate (animated) bar, used
 * while a stage has no measurable progress.
 */
export function ProgressBar({
  value,
  tone = "indigo",
}: {
  value?: number;
  tone?: "indigo" | "red";
}) {
  const color = tone === "red" ? "bg-red-500" : "bg-indigo-500";
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === undefined ? undefined : Math.round(value * 100)}
    >
      {value === undefined ? (
        <div className={`animate-indeterminate h-full w-1/3 rounded-full ${color}`} />
      ) : (
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${color}`}
          style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }}
        />
      )}
    </div>
  );
}
