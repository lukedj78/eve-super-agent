import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { RepoMemoryScreen } from "@/components/screens/memory/repo-memory-screen"
import { pageTitle } from "@/lib/page-title"
import { getRepoMemoryPage } from "@/lib/repo-memory/data"

export const generateMetadata = pageTitle("Screens.F9", "title")

// F9: what was learned about each repository, for the workspace; the repository chosen is in the address.
export default async function RepoMemoryPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string }>
}) {
  const { repo } = await searchParams
  const [t, f9, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F9"),
    getRepoMemoryPage(repo),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f9("title") }]}
    >
      <RepoMemoryScreen {...page} />
    </AppPage>
  )
}
