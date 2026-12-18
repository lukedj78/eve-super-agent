import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { TemplatesScreen } from "@/components/screens/admin/templates-screen"
import { pageTitle } from "@/lib/page-title"
import { getTemplatesPage } from "@/lib/templates/data"

export const generateMetadata = pageTitle("Screens.H13", "title")

// H13: where each Eve template lives in this app. Owners and admins only.
export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; view?: string }>
}) {
  const [t, h13, page, { show, view }] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H13"),
    getTemplatesPage(),
    searchParams,
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h13("title") }]}>
      <TemplatesScreen
        boards={page.boards}
        view={view === "list" || show ? "list" : "map"}
        filter={show === "web" || show === "channels" ? show : "all"}
      />
    </AppPage>
  )
}
