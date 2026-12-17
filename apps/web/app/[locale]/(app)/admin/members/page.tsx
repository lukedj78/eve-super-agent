import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import {
  cancelInvitation,
  changeRole,
  inviteMember,
  removeMember,
  resendInvitation,
} from "@/lib/admin/actions"
import { getMembers } from "@/lib/admin/data"
import { pageTitle } from "@/lib/page-title"
import { MembersView } from "@/components/screens/admin/h1-members"

export const generateMetadata = pageTitle("Admin", "members.title")

// H1: the workspace's people and open invitations, read on the server for the workspace the session is active in.
// Every write is a server action that checks the caller's role again; members see the page without its actions.
export default async function MembersPage() {
  const [t, members] = await Promise.all([
    getTranslations("Admin"),
    getMembers(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("members.title") }]}>
      <MembersView
        members={members}
        onInvite={inviteMember}
        onResend={resendInvitation}
        onCancelInvitation={cancelInvitation}
        onChangeRole={changeRole}
        onRemove={removeMember}
      />
    </AppPage>
  )
}
