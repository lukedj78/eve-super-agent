import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { HandoffSkeleton } from "@/components/screens/browser/d2-handoff"

export default async function HandoffLoading() {
  const [t, d2] = await Promise.all([
    getTranslations("Screens.D1"),
    getTranslations("Screens.D2"),
  ])
  return (
    <AppPage crumbs={[{ label: t("crumb") }, { label: d2("title") }]}>
      <HandoffSkeleton />
    </AppPage>
  )
}
