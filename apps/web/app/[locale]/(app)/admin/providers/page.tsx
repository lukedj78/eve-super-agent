import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { ProvidersScreen } from "@/components/screens/admin/providers-screen"
import { getProvidersPage } from "@/lib/admin/providers"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H3", "title")

// H3: the workspace's model providers, read on the server for the workspace the session is active in. Only owners
// and admins: a key is the company's account, so a member gets the page that does not exist.
export default async function ProvidersPage() {
  const [t, h3, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H3"),
    getProvidersPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h3("title") }]}>
      <ProvidersScreen {...page} />
    </AppPage>
  )
}
