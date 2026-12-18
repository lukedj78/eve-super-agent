import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { EvalsSkeleton } from "@/components/screens/admin/h11-evals"

export default async function EvalsLoading() {
  const [t, h11] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H11"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h11("title") }]}>
      <EvalsSkeleton />
    </AppPage>
  )
}
