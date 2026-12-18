import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AskScreen } from "@/components/screens/knowledge/knowledge-screens"
import { askKnowledge, getEmbeddingsInfo } from "@/lib/knowledge/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N6", "title")

// N6: the question is in the address (?q=), so a search can be shared and the back button works. The search reads
// only what this reader may open, inside the query.
export default async function AskPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const question = (await searchParams).q?.trim().slice(0, 500) ?? ""
  const [t, passages] = await Promise.all([
    getTranslations("Screens.knowledge"),
    question ? askKnowledge(question) : Promise.resolve([]),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
        { label: t("ask") },
      ]}
    >
      <AskScreen
        question={question}
        passages={passages.map((p) => ({
          id: p.chunkId,
          documentId: p.documentId,
          documentTitle: p.documentTitle,
          version: p.version,
          // Markdown's heading marks read as noise in a quote.
          content: p.content.replace(/(^|\s)#{1,6}\s+/g, "$1"),
          matchedBy: p.matchedBy,
        }))}
        embeddings={getEmbeddingsInfo()}
      />
    </AppPage>
  )
}
