import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { AccessScreen } from "@/components/screens/admin/access-screen"
import { getAccessPage } from "@/lib/access/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H8", "title")

// H8: who may ask Eve and approve what it does, by role, by channel and by name. Owners and admins only: a member gets
// the page that does not exist.
export default async function AccessPage() {
  const [t, h8, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H8"),
    getAccessPage(),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h8("title") }]}>
      <AccessScreen {...page} />
    </AppPage>
  )
}
