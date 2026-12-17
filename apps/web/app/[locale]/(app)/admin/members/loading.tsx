import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { MembersSkeleton } from "@/components/screens/admin/h1-members"

export default async function MembersLoading() {
  const t = await getTranslations("Admin")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("members.title") }]}>
      <MembersSkeleton />
    </AppPage>
  )
}
