import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { RunDetailSkeleton } from "@/components/screens/work/e13-runs"

export default async function RunLoading() {
  const t = await getTranslations("Screens.E13")
  return (
    <AppPage
      crumbs={[{ label: t("area") }, { label: t("title"), href: "/runs" }]}
    >
      <RunDetailSkeleton />
    </AppPage>
  )
}
