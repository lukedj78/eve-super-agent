import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ApprovalsSkeleton } from "@/components/screens/admin/h4-approvals"

export default async function ApprovalsLoading() {
  const [t, h4] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H4"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h4("title") }]}>
      <ApprovalsSkeleton actions={0} lines={2} />
    </AppPage>
  )
}
