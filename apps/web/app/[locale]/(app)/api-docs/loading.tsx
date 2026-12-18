import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ApiDocsSkeleton } from "@/components/screens/work/e2-api-docs"

export default async function ApiDocsLoading() {
  const t = await getTranslations("Screens.E2")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ApiDocsSkeleton />
    </AppPage>
  )
}
