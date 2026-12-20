import type { AccentTheme } from "@/models/workout";

export type FaviconMode = "dark" | "light";

export interface FaviconPalette {
  bg: string;
  pillar: string;
  arms: string;
}

export const FAVICON_PALETTES: Record<AccentTheme, Record<FaviconMode, FaviconPalette>> = {
  purple: {
    dark: { bg: "#4f378b", pillar: "#d0bcff", arms: "#eaddff" },
    light: { bg: "#eaddff", pillar: "#6750a4", arms: "#21005d" },
  },
  blue: {
    dark: { bg: "#284777", pillar: "#aac7ff", arms: "#d6e3ff" },
    light: { bg: "#d6e3ff", pillar: "#415f91", arms: "#001b3e" },
  },
  sage: {
    dark: { bg: "#255025", pillar: "#a3d398", arms: "#bef0b2" },
    light: { bg: "#bef0b2", pillar: "#3c6939", arms: "#002204" },
  },
  terracotta: {
    dark: { bg: "#723523", pillar: "#ffb5a0", arms: "#ffdbd1" },
    light: { bg: "#ffdbd1", pillar: "#8f4c38", arms: "#3a0b01" },
  },
};

function resolvePalette(accent: string, mode: FaviconMode): FaviconPalette {
  const key = accent as AccentTheme;
  const group = FAVICON_PALETTES[key] ?? FAVICON_PALETTES.purple;
  return group[mode] ?? group.dark;
}

export function buildFaviconSvg(accent: string, mode: FaviconMode): string {
  const { bg, pillar, arms } = resolvePalette(accent, mode);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">` +
    `<rect width="64" height="64" rx="18" fill="${bg}" />` +
    `<rect x="15" y="13" width="9.5" height="38" rx="4" fill="${pillar}" />` +
    `<path d="M28.6 31.2L41.8 14.3C42.4 13.5 43.35 13 44.38 13H48.2C49.65 13 50.44 14.7 49.5 15.82L36.5 31.7L49.75 48.12C50.68 49.26 49.87 51 48.4 51H44.45C43.42 51 42.45 50.52 41.83 49.7L28.6 32.8C28.18 32.3 28.18 31.7 28.6 31.2Z" fill="${arms}" />` +
    `</svg>`
  );
}

export function buildFaviconDataUri(accent: string, mode: FaviconMode): string {
  return `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(accent, mode))}`;
}

export function syncAppFavicon(accent: string, mode: FaviconMode): void {
  if (typeof document === "undefined") return;
  const link = document.querySelector<HTMLLinkElement>(
    'link#app-favicon-svg, link[rel="icon"][type="image/svg+xml"]'
  );
  if (!link) return;
  link.href = buildFaviconDataUri(accent, mode);
}
