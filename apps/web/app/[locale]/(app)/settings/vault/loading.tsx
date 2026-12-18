import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { VaultSkeleton } from "@/components/screens/settings/g9-vault"

export default async function VaultLoading() {
  const [t, g9] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G9"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g9("title") }]}>
      <VaultSkeleton />
    </AppPage>
  )
}
