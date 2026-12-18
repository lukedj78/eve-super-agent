import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { DocumentsSkeleton } from "@/components/screens/knowledge/n1-documents"

export default async function DocumentsLoading() {
  const t = await getTranslations("Screens.knowledge")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("documents") }]}>
      <DocumentsSkeleton />
    </AppPage>
  )
}
