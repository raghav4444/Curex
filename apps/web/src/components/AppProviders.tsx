"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { LocaleCode } from "@aetherrx/config";

export type ThemePreference = "light" | "dark" | "system";

interface AppPreferencesContextValue {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  setTheme: (next: ThemePreference) => void;
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => {},
  locale: "en",
  setLocale: () => {},
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [locale, setLocaleState] = useState<LocaleCode>("en");

  useEffect(() => {
    const savedTheme = localStorage.getItem("aetherrx_theme") as ThemePreference | null;
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
      setThemeState(savedTheme);
    }
    const savedLocale = localStorage.getItem("aetherrx_locale") as LocaleCode | null;
    if (savedLocale === "en" || savedLocale === "hi") {
      setLocaleState(savedLocale);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      setResolvedTheme(dark ? "dark" : "light");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  const setTheme = (next: ThemePreference) => {
    setThemeState(next);
    localStorage.setItem("aetherrx_theme", next);
  };

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    localStorage.setItem("aetherrx_locale", next);
  };

  return (
    <AppPreferencesContext.Provider value={{ theme, resolvedTheme, setTheme, locale, setLocale }}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  return useContext(AppPreferencesContext);
}
