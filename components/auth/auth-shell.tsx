import type { ReactNode } from "react";
import { ThemeToggle } from "../ui/theme-toggle";

const PROMISES = [
  {
    title: "Every answer shows its source",
    body: "Answers cite the exact document and page. If your documents don't cover it, we say so.",
  },
  {
    title: "Private by default",
    body: "Your documents and everything derived from them are visible only to you.",
  },
  {
    title: "Always the latest version",
    body: "Upload a new version and answers stop using the old one.",
  },
];

/** Two-column layout for the sign-in and sign-up pages. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-zinc-950 p-12 text-zinc-100 lg:flex">
        <Logo />
        <div className="flex max-w-md flex-col gap-8">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Ask your documents.
            <br />
            <span className="text-zinc-400 dark:text-zinc-500">Get answers you can check.</span>
          </h2>
          <ul className="flex flex-col gap-5">
            {PROMISES.map((p) => (
              <li key={p.title} className="flex gap-3">
                <CheckIcon />
                <div>
                  <p className="text-sm font-medium">{p.title}</p>
                  <p className="mt-0.5 text-sm text-zinc-400 dark:text-zinc-500">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">ViralLens Docs</p>
      </aside>

      <main className="relative flex flex-col items-center justify-center bg-white dark:bg-zinc-900 px-6 py-12">
        <ThemeToggle className="absolute top-4 right-4" />
        <div className="mb-10 lg:hidden">
          <Logo dark />
        </div>
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}

function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`grid size-8 place-items-center rounded-lg text-sm font-bold ${
          dark ? "bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 text-white" : "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
        }`}
      >
        VL
      </div>
      <span
        className={`text-sm font-semibold ${dark ? "text-zinc-900 dark:text-zinc-100" : "text-white"}`}
      >
        ViralLens Docs
      </span>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      className="mt-0.5 size-4 shrink-0 text-emerald-400"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}
