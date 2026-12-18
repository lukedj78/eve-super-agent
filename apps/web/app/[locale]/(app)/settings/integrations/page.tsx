import { isIntegrationService } from "@eve-super-agent/db"
import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { IntegrationNotice } from "@/components/screens/settings/g2-integrations"
import { IntegrationsScreen } from "@/components/screens/settings/integrations-screen"
import { getIntegrationsPage } from "@/lib/integrations/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.G2", "title")

const REASONS = new Set(["denied", "failed", "notConfigured"])

// G2: the services the signed-in person connected for Eve in the active workspace, read on the server. Back from a
// service's page, the address says how it went (`?connected=gmail`, `?failed=gmail&reason=denied`).
export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [t, g2, page, query] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G2"),
    getIntegrationsPage(),
    searchParams,
  ])
  const connected = query.connected
  const failed = query.failed
  const reason = String(query.reason ?? "failed")
  const notice: IntegrationNotice | undefined = isIntegrationService(connected)
    ? { kind: "connected", service: connected }
    : isIntegrationService(failed)
      ? {
          kind: REASONS.has(reason)
            ? (reason as IntegrationNotice["kind"])
            : "failed",
          service: failed,
        }
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g2("title") }]}>
      <IntegrationsScreen {...page} notice={notice} />
    </AppPage>
  )
}
