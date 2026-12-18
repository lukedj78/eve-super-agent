import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WatchSkeleton } from "@/components/screens/admin/h10-watch"

export default async function WatchLoading() {
  const [t, h10] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H10"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h10("title") }]}>
      <WatchSkeleton />
    </AppPage>
  )
}
