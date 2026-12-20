import { describe, expect, test } from "bun:test";
import { FAVICON_PALETTES, buildFaviconDataUri, buildFaviconSvg } from "./favicon";

describe("favicon helper", () => {
  const accents = ["purple", "blue", "sage", "terracotta"] as const;
  const modes = ["dark", "light"] as const;

  test("renders valid SVG markup with exact M3 palette colors for all accents and modes", () => {
    for (const accent of accents) {
      for (const mode of modes) {
        const palette = FAVICON_PALETTES[accent][mode];
        const svg = buildFaviconSvg(accent, mode);
        expect(svg).toContain('viewBox="0 0 64 64"');
        expect(svg).toContain(`fill="${palette.bg}"`);
        expect(svg).toContain(`fill="${palette.pillar}"`);
        expect(svg).toContain(`fill="${palette.arms}"`);
      }
    }
  });

  test("encodes SVG into a data URI that decodes back to the exact SVG", () => {
    const uri = buildFaviconDataUri("sage", "light");
    expect(uri.startsWith("data:image/svg+xml,")).toBe(true);
    const decoded = decodeURIComponent(uri.slice("data:image/svg+xml,".length));
    expect(decoded).toBe(buildFaviconSvg("sage", "light"));
  });

  test("falls back to purple when given an unknown accent key", () => {
    expect(buildFaviconSvg("unknown", "dark")).toBe(buildFaviconSvg("purple", "dark"));
    expect(buildFaviconSvg("unknown", "light")).toBe(buildFaviconSvg("purple", "light"));
  });
});
