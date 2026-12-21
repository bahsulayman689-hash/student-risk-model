"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "dark" | "light";
const STORAGE_KEY = "sentinel-theme";

export default function ThemeToggle({ compactInSidebar = false }: { compactInSidebar?: boolean }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const saved = document.documentElement.dataset.theme;
    setTheme(saved === "light" ? "light" : "dark");
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The current page still changes theme when browser storage is unavailable.
    }
  };

  const Icon = theme === "dark" ? Sun : Moon;
  const targetTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${targetTheme} mode`}
      aria-pressed={theme === "light"}
      title={`Switch to ${targetTheme} mode`}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-edge bg-surface/60 text-mist transition hover:border-iris hover:text-iris ${compactInSidebar ? "md:h-8 md:w-8 md:rounded-lg" : ""}`}
    >
      <Icon size={18} className={compactInSidebar ? "md:h-4 md:w-4" : ""} aria-hidden="true" />
    </button>
  );
}
