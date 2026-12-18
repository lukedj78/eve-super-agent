import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WatchesSkeleton } from "@/components/screens/work/e10-watches"

export default async function WatchesLoading() {
  const t = await getTranslations("Screens.E10")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <WatchesSkeleton />
    </AppPage>
  )
}
