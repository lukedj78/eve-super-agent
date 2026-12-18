import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { KnowledgeSettingsSkeleton } from "@/components/screens/knowledge/n9-settings"

export default async function KnowledgeSettingsLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("settings") },
      ]}
    >
      <KnowledgeSettingsSkeleton />
    </AppPage>
  )
}
