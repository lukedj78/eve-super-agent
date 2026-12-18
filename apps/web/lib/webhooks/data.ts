import "server-only"

import { getDb, listDeliveries, listWebhooks } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Delivery, Webhook } from "@/components/screens/admin/h9-webhooks"
import { isManager } from "@/lib/admin/audit"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionTenant } from "@/lib/session"

// Webhooks (H9) as the page shows them: each endpoint with its address, the last four characters of its token and how
// its last calls went, then the workspace's latest calls. Owners and admins only: an endpoint starts work for the whole
// workspace.

/** The address other systems call; the page shows it whole, the endpoint's row only its path. */
export const webhookPath = (id: string) => `/api/hooks/${id}`

export type WebhooksPage = {
  webhooks: Webhook[]
  deliveries: Delivery[]
}

/** H9, for owners and admins; null for a member: the page is not theirs. */
export async function getWebhooksPage(
  now: Date = new Date()
): Promise<WebhooksPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [hooks, calls, timeZone, format, t] = await Promise.all([
    listWebhooks(db, tenant.organizationId),
    listDeliveries(db, tenant.organizationId),
    personTimeZone(tenant.userId),
    getFormatter(),
    getTranslations("Screens.H9"),
  ])
  const day = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    })
  const when = (date: Date) =>
    day(date) === day(now)
      ? format.dateTime(date, { timeZone, hour: "2-digit", minute: "2-digit" })
      : format.dateTime(date, { timeZone, month: "short", day: "numeric" })
  return {
    webhooks: hooks.map((hook) => ({
      id: hook.id,
      name: hook.name,
      path: webhookPath(hook.id),
      tokenEnd: hook.tokenEnd,
      starts: hook.starts,
      lastDelivery: hook.lastDeliveryAt
        ? format.relativeTime(hook.lastDeliveryAt, now)
        : undefined,
      state: hook.state,
    })),
    deliveries: calls.map((call) => ({
      id: call.id,
      when: when(call.receivedAt),
      endpoint: call.endpoint,
      result: call.result,
      note: call.note || t(`resultNote.${call.result}`),
    })),
  }
}
