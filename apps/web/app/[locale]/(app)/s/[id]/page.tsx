import { getLocale, getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SessionLinkScreen } from "@/components/screens/chat/session-link-screen"
import { redirect } from "@/i18n/navigation"
import { getSessionLinkPage } from "@/lib/chats/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.B4", "pageTitle")

// B4: a session's link. One's own session opens in the chat; a colleague's stays theirs (eve gives a session to
// whoever started it), so the page says whose it is and how to get a copy; a link that leads nowhere says so.
export default async function SessionLinkPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const [{ id }, locale] = await Promise.all([params, getLocale()])
  const page = await getSessionLinkPage(id)
  if (page.found && page.own)
    return redirect({ href: `/chat/${encodeURIComponent(id)}`, locale })
  const [t, b4] = await Promise.all([
    getTranslations("Chat"),
    getTranslations("Screens.B4"),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("crumb"), href: "/chat" },
        { label: b4("pageTitle") },
      ]}
    >
      <SessionLinkScreen owner={page.found ? page.owner : undefined} />
    </AppPage>
  )
}
