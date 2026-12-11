"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "@/lib/theme/use-theme";

const NEXT: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const ICON = { system: Monitor, light: Sun, dark: Moon };
const LABEL = { system: "System theme", light: "Light theme", dark: "Dark theme" };

/** Cycles System → Light → Dark. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { preference, setPreference } = useTheme();
  const Icon = ICON[preference];

  return (
    <button
      type="button"
      onClick={() => setPreference(NEXT[preference])}
      className={`rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 ${className}`}
      aria-label={`${LABEL[preference]}. Click to switch to ${LABEL[NEXT[preference]].toLowerCase()}.`}
      title={`${LABEL[preference]} (click to change)`}
    >
      <Icon className="size-4" />
    </button>
  );
}
