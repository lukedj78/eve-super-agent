import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { WebhooksSkeleton } from "@/components/screens/admin/h9-webhooks"

export default async function WebhooksLoading() {
  const [t, h9] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H9"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h9("title") }]}>
      <WebhooksSkeleton />
    </AppPage>
  )
}
