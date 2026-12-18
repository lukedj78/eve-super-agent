import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { EvalsScreen } from "@/components/screens/admin/evals-screen"
import { getEvalsPage } from "@/lib/evals/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H11", "title")

// H11: how each module does on its evals, recorded by `eve eval` from the command line. Owners and admins only.
export default async function EvalsPage() {
  const [t, h11, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H11"),
    getEvalsPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h11("title") }]}>
      <EvalsScreen {...page} />
    </AppPage>
  )
}
