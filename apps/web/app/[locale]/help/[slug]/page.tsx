import { notFound } from "next/navigation"
import { customerChatPlace, getDb } from "@eve-super-agent/db"

import { CustomerChatScreen } from "@/components/screens/channels/i9-customer-chat"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.I9", "pageTitle")

// I9, outside the shell and without signing in: a business's public chat, where its customers talk to Eve speaking
// for it. An address no workspace has gets the page that does not exist; a workspace that has not turned the chat on
// (Customer support in H2, Web chat in K3) says it is not available.
export default async function CustomerChatPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const place = await customerChatPlace(getDb(), slug)
  if (!place) notFound()
  return (
    <CustomerChatScreen
      slug={slug}
      business={place.business}
      open={place.open}
    />
  )
}
