import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { CodeRunSkeleton } from "@/components/screens/workruns/e4-code-run"

export default async function CodeRunLoading() {
  const t = await getTranslations("Screens.E4")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <CodeRunSkeleton />
    </AppPage>
  )
}
