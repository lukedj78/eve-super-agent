import { getTranslations } from "next-intl/server"

import { Showcase } from "@/components/showcase/showcase"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Showcase", "title")

// The design system sheet (board M1): every installed component, light and dark. Each new component
// installed in the app gets its panel in components/showcase (rule R-1 in .workflow/tasks.md).
export default async function ShowcasePage() {
  const t = await getTranslations("Showcase")
  return <Showcase title={t("title")} intro={t("intro")} />
}
