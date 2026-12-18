import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ManagersOnly } from "@/components/screens/knowledge/knowledge-parts"
import { KnowledgeSettingsScreen } from "@/components/screens/knowledge/knowledge-screens"
import { getKnowledgeSettingsPage } from "@/lib/knowledge/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N9", "title")

// N9: the workspace's knowledge settings, for owners and admins; the embedding model is the environment's, read only.
export default async function KnowledgeSettingsPage() {
  const [t, n9, page] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getTranslations("Screens.N9"),
    getKnowledgeSettingsPage(),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("settings") },
      ]}
    >
      {page ? (
        <KnowledgeSettingsScreen
          settings={page.settings}
          uploads={page.uploads}
          embeddings={page.embeddings}
        />
      ) : (
        <ManagersOnly title={n9("title")} />
      )}
    </AppPage>
  )
}
