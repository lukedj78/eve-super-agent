import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

/** A page's `generateMetadata`: its title from messages/, followed by the product's name (the root layout's template). */
export function pageTitle(
  namespace:
    | "Admin"
    | "Auth"
    | "Chat"
    | "Screens.B4"
    | "Screens.B14"
    | "Screens.B17"
    | "Screens.C1"
    | "Screens.D2"
    | "Screens.E1"
    | "Screens.E2"
    | "Screens.E3"
    | "Screens.E10"
    | "Screens.E12"
    | "Screens.E13"
    | "Screens.E15"
    | "Screens.E16"
    | "Screens.F1"
    | "Screens.F2"
    | "Screens.F3"
    | "Screens.F4"
    | "Screens.F5"
    | "Screens.F6"
    | "Screens.F9"
    | "Screens.F7"
    | "Screens.F8"
    | "Screens.F10"
    | "Screens.F11"
    | "Screens.G2"
    | "Screens.G5"
    | "Screens.G6"
    | "Screens.G7"
    | "Screens.G8"
    | "Screens.G9"
    | "Screens.G3"
    | "Screens.H2"
    | "Screens.H3"
    | "Screens.H4"
    | "Screens.H5"
    | "Screens.H7"
    | "Screens.H8"
    | "Screens.H9"
    | "Screens.H10"
    | "Screens.H11"
    | "Screens.H12"
    | "Screens.H13"
    | "Screens.I9"
    | "Screens.K1"
    | "Screens.K2"
    | "Screens.K3"
    | `Screens.N${number}`
    | "Settings"
    | "Showcase",
  key: string
) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations(namespace)
    return { title: t(key) }
  }
}
