import { pixelBasedPreset, type TailwindConfig } from "react-email"

/**
 * The Eve tokens (DESIGN.md, light theme: pure white, ink text, the highlighter yellow only on the one action) as literal
 * hex values under the app's names: email clients read neither CSS variables nor globals.css, and <Tailwind> inlines
 * these at render. Light only (the mail client decides the rest). Pixel sizes, because many clients ignore rem.
 */
export const theme: TailwindConfig = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors: {
        primary: "#e4f222",
        "on-primary": "#0c0a08",
        link: "#0c0a08",
        surface: "#f4f4f5",
        "surface-raised": "#ffffff",
        "surface-sunken": "#f4f4f5",
        "on-surface": "#0c0a08",
        "on-surface-strong": "#3f3f46",
        "on-surface-muted": "#6d6c6b",
        outline: "#e5e7eb",
        ink: "#0c0a08",
      },
      fontFamily: {
        sans: ["'Inter'", "-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "Helvetica", "Arial", "sans-serif"],
        mono: ["'Geist Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      fontSize: {
        small: ["13px", { lineHeight: "19px" }],
        label: ["14px", { lineHeight: "20px" }],
        body: ["16px", { lineHeight: "24px" }],
        brand: ["20px", { lineHeight: "26px" }],
        heading: ["28px", { lineHeight: "35px" }],
        code: ["36px", { lineHeight: "44px" }],
      },
      borderRadius: { card: "12px", control: "6px" },
      maxWidth: { email: "600px" },
    },
  },
}
