import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { GraphSkeleton } from "@/components/screens/knowledge/n10-graph"

export default async function GraphLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: t("graph") },
      ]}
    >
      <GraphSkeleton />
    </AppPage>
  )
}
