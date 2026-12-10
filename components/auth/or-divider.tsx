export function OrDivider() {
  return (
    <div className="flex items-center gap-3" role="separator">
      <div className="h-px flex-1 bg-zinc-200" />
      <span className="text-xs uppercase tracking-wide text-zinc-400">or</span>
      <div className="h-px flex-1 bg-zinc-200" />
    </div>
  );
}
