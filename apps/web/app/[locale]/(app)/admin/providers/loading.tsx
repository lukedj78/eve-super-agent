import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ProvidersSkeleton } from "@/components/screens/admin/h3-providers"

export default async function ProvidersLoading() {
  const [t, h3] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H3"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h3("title") }]}>
      <ProvidersSkeleton rows={2} />
    </AppPage>
  )
}
