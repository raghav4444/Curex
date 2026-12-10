"use client";

import React from "react";
import { Sun, Moon, Monitor, Globe } from "lucide-react";
import { useAppPreferences } from "./AppProviders";

export function ThemeLocaleBar() {
  const { theme, setTheme, locale, setLocale } = useAppPreferences();

  const cycleTheme = () => {
    const order = ["light", "dark", "system"] as const;
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]!);
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setLocale(locale === "en" ? "hi" : "en")}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
        aria-label="Switch interface language between English and Hindi"
        title="Switch English / हिन्दी"
      >
        <Globe className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
        <span>{locale === "en" ? "EN" : "हिं"}</span>
      </button>

      <button
        type="button"
        onClick={cycleTheme}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
        aria-label={`Theme mode: ${theme}. Click to cycle Light, Dark, or System`}
        title={`Theme: ${theme}`}
      >
        {theme === "light" ? (
          <Sun className="h-3.5 w-3.5 text-[#B86E0B]" />
        ) : theme === "dark" ? (
          <Moon className="h-3.5 w-3.5 text-[#C7F36B]" />
        ) : (
          <Monitor className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
        )}
        <span className="capitalize hidden sm:inline">{theme}</span>
      </button>
    </div>
  );
}
