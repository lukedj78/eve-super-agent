import "server-only"

import { getDb, listRecentCitations, listSources } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Citation, Source } from "@/components/screens/memory/f6-sources"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Sources (F6) as the page shows them: the workspace's sources with their state, the first that stopped answering,
// and what Eve quoted from them in the last week. Owners and admins only.

export type SourcesPage = {
  sources: Source[]
  citations: Citation[]
  problem?: { sourceId: string; message: string }
}

/** F6, for owners and admins; null for a member. */
export async function getSourcesPage(
  now: Date = new Date()
): Promise<SourcesPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [records, quotes, format, t] = await Promise.all([
    listSources(db, tenant.organizationId),
    listRecentCitations(db, tenant.organizationId, 7, now),
    getFormatter(),
    getTranslations("Screens.F6"),
  ])
  const broken = records.find((record) => record.status === "error")
  return {
    sources: records.map((record) => ({
      id: record.id,
      name: record.name,
      kind: record.kind,
      location: record.location.replace(/^https:\/\//, "").replace(/\/$/, ""),
      items: record.items ?? undefined,
      synced: record.lastSyncedAt
        ? format.relativeTime(record.lastSyncedAt, now)
        : t("never"),
      status: record.status,
      audience: t(`audienceOf.${record.audience}`),
      audienceId: record.audience,
    })),
    citations: quotes.map((quote) => ({
      id: quote.id,
      quote: quote.quote,
      source: quote.source,
      place: quote.place,
      askedBy: quote.askedBy ?? t("former"),
      when: format.relativeTime(quote.askedAt, now),
    })),
    problem: broken
      ? {
          sourceId: broken.id,
          message: broken.lastError || t("problemDefault"),
        }
      : undefined,
  }
}
