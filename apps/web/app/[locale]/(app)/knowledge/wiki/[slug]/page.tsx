import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiPageScreen } from "@/components/screens/knowledge/knowledge-screens"
import { knowledgeWords, wikiGraph } from "@/lib/knowledge/view"
import { getWikiPage } from "@/lib/knowledge/wiki-data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const page = await getWikiPage((await params).slug).catch(() => null)
  const t = await getTranslations("Screens.N11")
  return { title: page?.page.title ?? t("errorPageTitle") }
}

// N11: one page the reader may open; one they may not is not found, the same as one that does not exist.
export default async function WikiPagePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [t, words, found] = await Promise.all([
    getTranslations("Screens.knowledge"),
    knowledgeWords(),
    getWikiPage(decodeURIComponent(slug)),
  ])
  if (!found) notFound()
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: found.page.title },
      ]}
    >
      <WikiPageScreen
        page={words.pageDetail(found.page)}
        graph={wikiGraph(found.graph)}
        manager={found.manager}
      />
    </AppPage>
  )
}
