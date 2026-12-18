import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiIndexScreen } from "@/components/screens/knowledge/knowledge-screens"
import { knowledgeWords } from "@/lib/knowledge/view"
import { getWikiIndex } from "@/lib/knowledge/wiki-data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N7", "title")

// N7: the pages the reader may open, and the new pages Eve proposes.
export default async function WikiPage() {
  const [t, words, index] = await Promise.all([
    getTranslations("Screens.knowledge"),
    knowledgeWords(),
    getWikiIndex(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("wiki") }]}>
      <WikiIndexScreen
        pages={index.pages.map(words.wikiPage)}
        proposals={index.proposals.map(words.proposal)}
      />
    </AppPage>
  )
}
