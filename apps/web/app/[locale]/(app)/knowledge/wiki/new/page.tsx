import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiEditorScreen } from "@/components/screens/knowledge/knowledge-screens"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.N8", "newTitle")

// N8 for a page that does not exist yet.
export default async function NewWikiPage() {
  const [t, n8] = await Promise.all([
    getTranslations("Screens.knowledge"),
    getTranslations("Screens.N8"),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
        { label: n8("newTitle") },
      ]}
    >
      <WikiEditorScreen page={null} />
    </AppPage>
  )
}
