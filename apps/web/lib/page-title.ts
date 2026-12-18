import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

/** A page's `generateMetadata`: its title from messages/, followed by the product's name (the root layout's template). */
export function pageTitle(
  namespace: "Admin" | "Auth" | "Chat" | "Screens.E1" | "Screens.E2" | "Settings" | "Showcase",
  key: string
) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations(namespace)
    return { title: t(key) }
  }
}
