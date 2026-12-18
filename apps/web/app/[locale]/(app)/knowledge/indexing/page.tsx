import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ManagersOnly } from "@/components/screens/knowledge/knowledge-parts"
import { IndexingScreen } from "@/components/screens/knowledge/knowledge-screens"
import { getIndexingPage } from "@/lib/knowledge/data"
import { knowledgeWords } from "@/lib/knowledge/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N5", "title")

// N5: where every document of the workspace stands, for owners and admins; anyone else is told whose page it is.
export default async function IndexingPage() {
  const [t, n5, words, page] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getTranslations("Screens.N5"),
    knowledgeWords(),
    getIndexingPage(),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("indexing") },
      ]}
    >
      {page ? (
        <IndexingScreen
          documents={page.documents.map(words.document)}
          embeddings={page.embeddings}
        />
      ) : (
        <ManagersOnly title={n5("title")} />
      )}
    </AppPage>
  )
}
