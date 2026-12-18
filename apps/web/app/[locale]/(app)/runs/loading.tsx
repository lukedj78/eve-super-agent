import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { RunsSkeleton } from "@/components/screens/work/e13-runs"

export default async function RunsLoading() {
  const t = await getTranslations("Screens.E13")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <RunsSkeleton />
    </AppPage>
  )
}
