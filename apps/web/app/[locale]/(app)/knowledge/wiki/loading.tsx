import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiIndexSkeleton } from "@/components/screens/knowledge/n7-wiki"

export default async function WikiLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("wiki") }]}>
      <WikiIndexSkeleton />
    </AppPage>
  )
}
