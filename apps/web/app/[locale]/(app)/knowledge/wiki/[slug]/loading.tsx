import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiPageSkeleton } from "@/components/screens/knowledge/n11-page"

export default async function WikiPageLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
      ]}
    >
      <WikiPageSkeleton />
    </AppPage>
  )
}
