import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { DocumentState } from "@/components/screens/knowledge/knowledge-parts"
import { DocumentsScreen } from "@/components/screens/knowledge/knowledge-screens"
import { DOCUMENT_STATES, getDocumentsPage } from "@/lib/knowledge/data"
import { knowledgeWords } from "@/lib/knowledge/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N1", "title")

// N1: the documents the reader may open, in the workspace the session is active in. The folder and the filters are in
// the address (?folder=&q=&tag=&state=); every write is a server action that reads the session again.
export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    folder?: string
    q?: string
    tag?: string
    state?: string
  }>
}) {
  const params = await searchParams
  const state = DOCUMENT_STATES.find((s) => s === params.state) as
    DocumentState | undefined
  const filter = {
    folder: params.folder || undefined,
    q: params.q?.trim().slice(0, 200) || undefined,
    tag: params.tag || undefined,
    state,
  }
  const [t, words, page] = await Promise.all([
    getTranslations("Screens.knowledge"),
    knowledgeWords(),
    getDocumentsPage(filter),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("documents") }]}>
      <DocumentsScreen
        folders={page.folders.map((f) => ({
          id: f.id,
          name: f.name,
          count: f.documents,
          visibility: f.visibility,
        }))}
        documents={page.documents.map(words.document)}
        tags={page.tags}
        total={page.total}
        filter={filter}
        manager={page.manager}
      />
    </AppPage>
  )
}
