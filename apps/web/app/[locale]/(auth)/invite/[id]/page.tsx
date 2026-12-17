import { InviteForm } from "@/components/auth/invite-form"
import { getInvite } from "@/lib/invite/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "invite.pageTitle")

// A5: the page the invitation email links to. Read on the server: the workspace, who invited, and whether the
// invitation still works; the person then signs in with a code sent to the invited address, which accepts it.
export default async function InvitePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <InviteForm invite={await getInvite(id)} />
}
