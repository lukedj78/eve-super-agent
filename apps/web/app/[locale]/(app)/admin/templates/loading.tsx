import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { TemplatesSkeleton } from "@/components/screens/admin/h13-templates"

export default async function TemplatesLoading() {
  const [t, h13] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H13"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h13("title") }]}>
      <TemplatesSkeleton />
    </AppPage>
  )
}
