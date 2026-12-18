import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { WebhooksScreen } from "@/components/screens/admin/webhooks-screen"
import { pageTitle } from "@/lib/page-title"
import { getWebhooksPage } from "@/lib/webhooks/data"

export const generateMetadata = pageTitle("Screens.H9", "title")

// H9: the addresses other systems call to start Eve's work in this workspace. Owners and admins only: an endpoint
// starts work for everyone, so a member gets the page that does not exist.
export default async function WebhooksPage() {
  const [t, h9, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H9"),
    getWebhooksPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h9("title") }]}>
      <WebhooksScreen {...page} />
    </AppPage>
  )
}
