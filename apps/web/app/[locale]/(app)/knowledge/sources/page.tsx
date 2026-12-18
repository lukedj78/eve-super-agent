import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { SourcesScreen } from "@/components/screens/memory/sources-screen"
import { pageTitle } from "@/lib/page-title"
import { getSourcesPage } from "@/lib/sources/data"

export const generateMetadata = pageTitle("Screens.F6", "title")

// F6: where Eve reads company knowledge from, and what it quoted. Owners and admins only.
export default async function SourcesPage() {
  const [t, f6, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F6"),
    getSourcesPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f6("title") }]}
    >
      <SourcesScreen {...page} />
    </AppPage>
  )
}
