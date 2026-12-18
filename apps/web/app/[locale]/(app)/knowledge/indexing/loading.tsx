import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { IndexingSkeleton } from "@/components/screens/knowledge/n5-indexing"

export default async function IndexingLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("indexing") },
      ]}
    >
      <IndexingSkeleton />
    </AppPage>
  )
}
