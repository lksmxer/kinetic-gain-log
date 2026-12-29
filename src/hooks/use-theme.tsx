import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { syncAppFavicon } from "@/lib/favicon";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: ThemePreference;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: ResolvedTheme;
  themePreference: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
};

const initialState: ThemeProviderState = {
  theme: "dark",
  themePreference: "dark",
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

function readStoredPreference(storageKey: string, fallback: ThemePreference): ThemePreference {
  if (typeof window === "undefined") return fallback;
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === "dark" || stored === "light" || stored === "system") return stored;
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
  return fallback;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({
  children,
  defaultTheme = "dark",
  storageKey = "kinetic-gain-log-theme",
  ...props
}: ThemeProviderProps) {
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    readStoredPreference(storageKey, defaultTheme)
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => setSystemTheme(media.matches ? "dark" : "light");
    handleChange();
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  const theme: ResolvedTheme = themePreference === "system" ? systemTheme : themePreference;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.removeProperty("background-color");
    root.style.removeProperty("color");
    const accent = root.dataset.accent ?? "purple";
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const darkCanvas: Record<string, string> = {
        purple: "#141218",
        blue: "#111318",
        sage: "#11140f",
        terracotta: "#1a110f",
      };
      const lightCanvas: Record<string, string> = {
        purple: "#fef7ff",
        blue: "#f9f9ff",
        sage: "#f7fbf1",
        terracotta: "#fff8f6",
      };
      metaTheme.setAttribute(
        "content",
        theme === "dark" ? darkCanvas[accent] ?? "#141218" : lightCanvas[accent] ?? "#fef7ff"
      );
    }
    syncAppFavicon(accent, theme);
    try {
      window.localStorage.setItem(storageKey, themePreference);
    } catch {
      // Ignore storage errors
    }
  }, [theme, themePreference, storageKey]);

  const setThemeValue = useCallback((nextTheme: ThemePreference) => {
    setThemePreference(nextTheme);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      themePreference,
      setTheme: setThemeValue,
    }),
    [theme, themePreference, setThemeValue]
  );

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
