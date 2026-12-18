import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AskSkeleton } from "@/components/screens/knowledge/n6-ask"

export default async function AskLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("ask") },
      ]}
    >
      <AskSkeleton />
    </AppPage>
  )
}
