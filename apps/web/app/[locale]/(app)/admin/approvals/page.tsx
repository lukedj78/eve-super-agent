import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ApprovalsScreen } from "@/components/screens/admin/approvals-screen"
import { getApprovalsPage } from "@/lib/admin/audit"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H4", "title")

// H4: the workspace's approval policy, read on the server for the workspace the session is active in. Owners and
// admins change the defaults and the rules; a member reads them, so they know what Eve will ask before doing.
export default async function ApprovalsPage() {
  const [t, h4, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H4"),
    getApprovalsPage(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h4("title") }]}>
      <ApprovalsScreen {...page} />
    </AppPage>
  )
}
