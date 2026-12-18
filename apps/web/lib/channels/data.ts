import "server-only"

import {
  CHANNEL_KINDS,
  getDb,
  listWebhooks,
  listWorkspaceChannels,
  parseNumberPool,
  schema,
  type ChannelKindInstalled,
} from "@eve-super-agent/db"
import { and, eq, isNotNull } from "drizzle-orm"
import { getFormatter, getTranslations } from "next-intl/server"

import type {
  Channel,
  ChannelDetails,
  ChannelKind,
  ChannelsNotice,
} from "@/components/screens/admin/h7-channels"
import { isManager } from "@/lib/admin/audit"
import { channelConfigured, CHANNEL_SETTINGS } from "@/lib/channels/apps"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionTenant } from "@/lib/session"

// Channels (H7) as the page shows them: every channel Eve supports, in a fixed order, with its state and the one
// action it needs. Slack, Discord, GitHub and Linear are installed for the workspace here; email and texts come from
// the deployment's settings; webhooks from H9. Owners and admins only.

const ORDER: ChannelKind[] = [
  "slack",
  "discord",
  "email",
  "texts",
  "github",
  "linear",
  "webhook",
]

export type ChannelsPage = {
  channels: Channel[]
  details: Partial<Record<ChannelKind, ChannelDetails>>
  /** The installed channels whose app is on the server: Set up and Reconnect go to the service. */
  installable: ChannelKind[]
  notice?: ChannelsNotice
}

const isInstalled = (kind: ChannelKind): kind is ChannelKindInstalled =>
  (CHANNEL_KINDS as readonly string[]).includes(kind)

/** H7, for owners and admins; null for a member. `query` is the page's address after a service sent the admin back. */
export async function getChannelsPage(
  query: { connected?: string } = {},
  now: Date = new Date()
): Promise<ChannelsPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [installed, hooks, given, timeZone, format, t] = await Promise.all([
    listWorkspaceChannels(db, tenant.organizationId),
    listWebhooks(db, tenant.organizationId),
    db
      .select({ number: schema.agentNumber.number })
      .from(schema.agentNumber)
      .where(
        and(
          eq(schema.agentNumber.organizationId, tenant.organizationId),
          isNotNull(schema.agentNumber.number)
        )
      ),
    personTimeZone(tenant.userId),
    getFormatter(),
    getTranslations("Screens.H7"),
  ])
  const day = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  const email = process.env.EVE_AGENT_EMAIL?.trim() ?? ""
  const pool = parseNumberPool(process.env.EVE_MESSAGING_NUMBERS)
  const channels: Channel[] = []
  const details: ChannelsPage["details"] = {}
  let notice: ChannelsNotice | undefined
  for (const kind of ORDER) {
    if (isInstalled(kind)) {
      const row = installed.find((item) => item.kind === kind)
      if (row) {
        channels.push({ kind, status: row.status, detail: row.account })
        details[kind] = {
          mode: "installed",
          account: row.account,
          addedBy: row.installedByName ?? undefined,
          addedOn: day(row.installedAt),
          lastCheck: row.checkedAt
            ? format.relativeTime(row.checkedAt, now)
            : undefined,
          status: row.status,
        }
        if (row.status === "expired" && !notice)
          notice = {
            kind: "expired",
            channel: kind,
            detail: day(row.checkedAt ?? row.installedAt),
          }
        if (query.connected === kind && row.status === "connected")
          notice = { kind: "connected", channel: kind, detail: row.account }
      } else {
        channels.push({ kind, status: "setup" })
        if (!channelConfigured(kind))
          details[kind] = { mode: "missing", settings: CHANNEL_SETTINGS[kind] }
      }
    } else if (kind === "email") {
      channels.push(
        email
          ? { kind, status: "connected", detail: email }
          : { kind, status: "setup" }
      )
      details.email = email
        ? {
            mode: "server",
            label: "address",
            value: email,
            setting: "EVE_AGENT_EMAIL",
          }
        : { mode: "missing", settings: ["EVE_AGENT_EMAIL"] }
    } else if (kind === "texts") {
      const detail = t("detail.texts", {
        numbers: pool.length,
        given: given.filter((row) => row.number && pool.includes(row.number))
          .length,
      })
      channels.push(
        pool.length
          ? { kind, status: "connected", detail }
          : { kind, status: "setup" }
      )
      details.texts = pool.length
        ? {
            mode: "server",
            label: "numbers",
            value: detail,
            setting: "EVE_MESSAGING_NUMBERS",
          }
        : { mode: "missing", settings: ["EVE_MESSAGING_NUMBERS"] }
    } else {
      channels.push(
        hooks.length
          ? {
              kind,
              status: "connected",
              detail: t("detail.webhook", { count: hooks.length }),
            }
          : { kind, status: "setup" }
      )
    }
  }
  return {
    channels,
    details,
    installable: ORDER.filter(
      (kind) => isInstalled(kind) && channelConfigured(kind)
    ),
    notice,
  }
}
