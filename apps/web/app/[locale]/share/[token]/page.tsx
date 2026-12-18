import { notFound } from "next/navigation"
import { getLocale } from "next-intl/server"

import { SharedCopyScreen } from "@/components/screens/chat/shared-copy-screen"
import { redirect } from "@/i18n/navigation"
import { getSharedCopyPage } from "@/lib/chats/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.B14", "pageTitle")

// B14, outside the shell: a read-only copy of a conversation, frozen when it was shared. It opens for the people
// signed in to its workspace; a link that is not one of theirs, or does not exist, gets the page that does not exist.
export default async function SharedCopyPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const [{ token }, locale] = await Promise.all([params, getLocale()])
  const page = await getSharedCopyPage(token)
  if (page === "signed-out") return redirect({ href: "/sign-in", locale })
  if (page === null) notFound()
  return <SharedCopyScreen {...page} />
}
