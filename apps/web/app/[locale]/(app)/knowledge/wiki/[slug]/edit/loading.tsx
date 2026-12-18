import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WikiEditorSkeleton } from "@/components/screens/knowledge/n8-editor"

export default async function EditPageLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("wiki"), href: "/knowledge/wiki" },
      ]}
    >
      <WikiEditorSkeleton />
    </AppPage>
  )
}
