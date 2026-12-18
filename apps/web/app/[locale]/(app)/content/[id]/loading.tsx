import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ContentDraftSkeleton } from "@/components/screens/workruns/e8-content-draft"

export default async function ContentDraftLoading() {
  const t = await getTranslations("Screens.E8")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ContentDraftSkeleton />
    </AppPage>
  )
}
