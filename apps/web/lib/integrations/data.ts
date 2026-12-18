import "server-only"

import {
  getDb,
  INTEGRATION_SERVICES,
  listIntegrations,
  schedulesUsing,
  type IntegrationService,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { ChatConnection } from "@/components/screens/chat/b10-connections-menu"
import type { Integration } from "@/components/screens/settings/g2-integrations"
import { ICONS } from "@/lib/integrations/icons"
import { clientOf } from "@/lib/integrations/services"
import { personTimeZone } from "@/lib/schedules/data"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

const GOOGLE = new Set<IntegrationService>(["gmail", "calendar", "contacts"])

export type IntegrationsPage = {
  integrations: Integration[]
  /** How many of the person's schedules pause with each connected service. */
  pausing: Partial<Record<IntegrationService, number>>
}

/** G2 for the session's person in the workspace the session is active in: every service, connected or not. */
export async function getIntegrationsPage(
  now: Date = new Date()
): Promise<IntegrationsPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const [connected, timeZone, format, t] = await Promise.all([
    listIntegrations(db, tenant.organizationId, tenant.userId),
    personTimeZone(tenant.userId),
    getFormatter(),
    getTranslations("Screens.G2"),
  ])
  const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone })
  const yesterday = new Date(now.getTime() - 86_400_000)
  const day = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  const when = (date: Date, key: "checked" | "lastWorked") =>
    dayOf(date) === dayOf(now)
      ? t(`${key}.today`, {
          time: format.dateTime(date, {
            timeZone,
            hour: "numeric",
            minute: "2-digit",
          }),
        })
      : dayOf(date) === dayOf(yesterday)
        ? t(`${key}.yesterday`)
        : t(`${key}.day`, { date: day(date) })
  const canSeal = serverSecret() !== null
  const integrations = INTEGRATION_SERVICES.map((service): Integration => {
    const row = connected.find((item) => item.service === service)
    const base = {
      id: service,
      service,
      group: GOOGLE.has(service) ? ("google" as const) : ("work" as const),
      readOnly: service === "contacts" || undefined,
      configured: canSeal && clientOf(service) !== null,
    }
    if (!row) return { ...base, status: "available" }
    return {
      ...base,
      status: row.status,
      account: row.account,
      checked: row.checkedAt
        ? when(
            row.checkedAt,
            row.status === "attention" ? "lastWorked" : "checked"
          )
        : undefined,
    }
  })
  const pausing: IntegrationsPage["pausing"] = {}
  for (const row of connected)
    pausing[row.service] = await schedulesUsing(
      db,
      tenant.organizationId,
      tenant.userId,
      row.service
    )
  return { integrations, pausing }
}

/**
 * B10, the composer's connections menu: the person's connected services, each on by default, then the ones the
 * server can connect but the person has not yet. A service without an OAuth app on the server is left out: nothing in
 * the chat could connect it.
 */
export async function getChatConnections(): Promise<ChatConnection[]> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const [connected, t] = await Promise.all([
    listIntegrations(getDb(), tenant.organizationId, tenant.userId),
    getTranslations("Screens.G2"),
  ])
  const canSeal = serverSecret() !== null
  const rows = INTEGRATION_SERVICES.flatMap((service): ChatConnection[] => {
    const row = connected.find((item) => item.service === service)
    const base = {
      id: service,
      name: t(`service.${service}.name`),
      icon: ICONS[service],
    }
    if (row) return [{ ...base, detail: row.account, state: "on" }]
    if (!canSeal || clientOf(service) === null) return []
    return [{ ...base, detail: "", state: "not-connected" }]
  })
  return [
    ...rows.filter((row) => row.state !== "not-connected"),
    ...rows.filter((row) => row.state === "not-connected"),
  ]
}
