import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      fontFamily: {
        display: ["'Space Grotesk'", "system-ui", "-apple-system", "sans-serif"],
        sans: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      colors: {
        // KineticLog Obsidian-Violet / Porcelain-Violet tokens
        canvas: "var(--canvas)",
        track: "var(--surface-track)",
        toggle: "var(--surface-toggle)",
        smoke: "var(--button-smoke)",
        hairline: "var(--hairline)",
        "hairline-bar": "var(--hairline-bar)",
        rail: "var(--timeline-rail)",
        "key-border": "var(--key-border)",
        ink: "var(--ink)",
        "ink-soft": "var(--ink-soft)",
        "ink-muted": "var(--ink-muted)",
        "ink-inactive": "var(--ink-inactive)",
        "ink-subtle": "var(--ink-subtle)",
        "ink-eyebrow": "var(--ink-eyebrow)",
        "on-primary": "var(--on-primary)",
        "on-primary-muted": "var(--on-primary-muted)",
        "accent-text": "var(--primary-bright)",
        "accent-mid": "var(--accent-mid)",
        "accent-dim": "var(--accent-dim)",
        danger: "var(--danger)",

        // shadcn/ui token compatibility
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--on-primary)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        xs: "6px",
        sm: "10px",
        md: "12px",
        lg: "16px",
        xl: "20px",
        "2xl": "24px",
        pill: "60px",
        full: "9999px",
      },
      spacing: {
        section: "64px",
        "section-lg": "96px",
      },
      boxShadow: {
        "up-bar": "0 -10px 30px rgba(8, 7, 12, 0.35)",
        stuck: "0 12px 32px rgba(8, 7, 12, 0.45)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
