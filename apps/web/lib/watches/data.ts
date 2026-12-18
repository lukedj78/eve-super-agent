import "server-only"

import {
  getDb,
  listPageWatchAlerts,
  listPageWatches,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  Watch,
  WatchAlert,
  WatchFilter,
} from "@/components/screens/work/e10-watches"
import { getSessionTenant } from "@/lib/session"

// What Eve keeps an eye on (E10) as the page shows it: the person's own watches, narrowed by the kind in the address,
// and the last alerts they sent.

export type WatchesPage = {
  watches: Watch[]
  alerts: WatchAlert[]
}

export async function getWatchesPage(
  filter: WatchFilter
): Promise<WatchesPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const [records, alerts, t, format] = await Promise.all([
    listPageWatches(db, tenant.organizationId, tenant.userId),
    listPageWatchAlerts(db, tenant.organizationId, tenant.userId),
    getTranslations("Screens.E10"),
    getFormatter(),
  ])
  const now = new Date()
  return {
    watches: records
      .filter((record) => filter === "all" || record.kind === filter)
      .map((record) => ({
        id: record.id,
        title: record.what,
        site: record.site ?? t("web"),
        kind: record.kind,
        condition: record.condition || t("anyChange"),
        last: record.last ?? t("notChecked"),
        every: t(`every.${record.every}`),
        state: record.state,
      })),
    alerts: alerts.map((alert) => ({
      id: alert.id,
      title: alert.what,
      detail: alert.detail,
      at: format.relativeTime(alert.at, now),
    })),
  }
}
