import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { HandoffScreen } from "@/components/screens/browser/handoff-screen"
import { getHandoffPage } from "@/lib/browser-session/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.D2", "title")

// D2: take the screen over from Eve at a step it can't do, from a link that works a short time, for its person only.
export default async function HandoffPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.D1"),
    getHandoffPage(token),
  ])
  if (!page) notFound()
  return (
    <AppPage crumbs={[{ label: t("crumb") }, { label: page.handoff.task }]}>
      <HandoffScreen token={token} {...page} />
    </AppPage>
  )
}
