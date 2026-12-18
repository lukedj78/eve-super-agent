import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { FactorySkeleton } from "@/components/screens/work/e15-factory"

export default async function FactoryLoading() {
  const t = await getTranslations("Screens.E15")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <FactorySkeleton />
    </AppPage>
  )
}
