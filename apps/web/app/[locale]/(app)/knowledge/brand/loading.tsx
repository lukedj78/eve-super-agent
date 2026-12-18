import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { BrandContextSkeleton } from "@/components/screens/memory/f8-brand-context"

export default async function BrandLoading() {
  const [t, f8] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F8"),
  ])
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f8("title") }]}
    >
      <BrandContextSkeleton />
    </AppPage>
  )
}
