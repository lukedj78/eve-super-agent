import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { AuditScreen } from "@/components/screens/admin/audit-screen"
import { getAuditPage, isAuditRange } from "@/lib/admin/audit"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.H5", "title")

// H5: the workspace's changes and sign-ins in a period, newest first, read on the server for the workspace the session
// is active in. The period is in the address (?range=today|7d|30d|all), the last 7 days by default; the filter and the
// search work on what was read. Owners and admins only: for a member the page does not exist, as in the sidebar.
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>
}) {
  const requested = (await searchParams).range
  const range = isAuditRange(requested) ? requested : "7d"
  const [t, h5, events] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H5"),
    getAuditPage(range),
  ])
  if (!events) notFound()
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h5("title") }]}>
      <AuditScreen events={events} range={range} />
    </AppPage>
  )
}
