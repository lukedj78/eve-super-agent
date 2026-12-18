import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { InvestigationSkeleton } from "@/components/screens/workruns/e6-investigation"

export default async function InvestigationLoading() {
  const t = await getTranslations("Screens.E6")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <InvestigationSkeleton />
    </AppPage>
  )
}
