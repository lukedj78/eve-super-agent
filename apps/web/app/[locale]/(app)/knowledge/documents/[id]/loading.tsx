import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { DocumentSkeleton } from "@/components/screens/knowledge/n3-document"

export default async function DocumentLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: t("documents"), href: "/knowledge/documents" },
      ]}
    >
      <DocumentSkeleton />
    </AppPage>
  )
}
