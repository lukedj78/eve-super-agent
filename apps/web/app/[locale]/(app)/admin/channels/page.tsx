import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppPage } from "@/components/app/app-page"
import { ChannelsScreen } from "@/components/screens/admin/channels-screen"
import { getChannelsPage } from "@/lib/channels/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H7", "title")

// H7: where people reach Eve, for the whole workspace. Owners and admins only: adding Eve to a Slack workspace or a
// GitHub account speaks for everyone, so a member gets the page that does not exist.
export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{
    connected?: string
    failed?: string
    reason?: string
  }>
}) {
  const query = await searchParams
  const [t, h7, page] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H7"),
    getChannelsPage({ connected: query.connected }),
  ])
  if (!page) notFound()
  const failure = query.failed
    ? ["denied", "notConfigured"].includes(query.reason ?? "")
      ? query.reason!
      : "failed"
    : null
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h7("title") }]}>
      <ChannelsScreen {...page} failure={failure} />
    </AppPage>
  )
}
