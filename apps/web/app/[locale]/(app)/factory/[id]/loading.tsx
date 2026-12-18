import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { FactoryRunSkeleton } from "@/components/screens/workruns/e5-factory-run"

export default async function FactoryRunLoading() {
  const t = await getTranslations("Screens.E15")
  return (
    <AppPage
      crumbs={[{ label: t("area") }, { label: t("title"), href: "/factory" }]}
    >
      <FactoryRunSkeleton />
    </AppPage>
  )
}
