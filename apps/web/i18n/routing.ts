import { defineRouting } from "next-intl/routing"

// Single source of truth for locales (stack.locales in .workflow/meta.json).
export const routing = defineRouting({
  locales: ["en", "it"],
  defaultLocale: "en",
})
