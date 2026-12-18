import "server-only"

import {
  getDb,
  getWatchDefaults,
  listWatchedChannels,
  listWorkspaceChannels,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"

import type {
  RunbookDefaults,
  WatchBlocker,
  WatchedChannel,
} from "@/components/screens/admin/h10-watch"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Watched channels (H10) as the page shows them: the Slack channels Eve reads for alerts, the runbook defaults, and
// what stands in the way (the Watches module off, Slack not set up). Owners and admins only.

export type WatchPage = {
  channels: WatchedChannel[]
  runbook: RunbookDefaults
  blockers: WatchBlocker[]
}

/** H10, for owners and admins; null for a member. */
export async function getWatchPage(): Promise<WatchPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [channels, runbook, settings, installed] = await Promise.all([
    listWatchedChannels(db, tenant.organizationId),
    getWatchDefaults(db, tenant.organizationId),
    db
      .select({ modules: schema.tenantSettings.enabledModules })
      .from(schema.tenantSettings)
      .where(eq(schema.tenantSettings.organizationId, tenant.organizationId))
      .limit(1),
    listWorkspaceChannels(db, tenant.organizationId),
  ])
  const blockers: WatchBlocker[] = []
  if (!(settings[0]?.modules ?? []).includes("watches")) blockers.push("module")
  if (!installed.some((item) => item.kind === "slack")) blockers.push("slack")
  return { channels, runbook, blockers }
}
