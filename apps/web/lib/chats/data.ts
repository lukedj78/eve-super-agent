import "server-only"

import {
  chatTotals,
  chosenChatDevice,
  getEnabledModules,
  getChat,
  getDb,
  getModelProviderStatus,
  getModelRouting,
  getSharedChat,
  listChats,
  listProviderKeys,
  type ChatChannel,
  type ChatRecord,
  type ChatScope,
  schema,
} from "@eve-super-agent/db"
import { and, asc, desc, eq, inArray } from "drizzle-orm"
import { getFormatter, getTranslations } from "next-intl/server"

import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"
import type {
  ConversationRow,
  ConversationTotals,
} from "@/components/screens/chat/b17-all-conversations"
import type { SharedCopy } from "@/components/screens/chat/b14-shared-copy"
import type { DeviceChoice } from "@/components/screens/chat/b1-device-picker"

// The pages around conversations: every conversation with its usage (B17), a colleague's session opened from its link
// (B4) and a shared read-only copy (B14). Owners and admins see the workspace's conversations, everyone else their own.

/**
 * The composer's device choice (B1): null while the workspace has no browser module, or for a saved chat that never
 * offered it; a new chat starts on auto, a saved one shows what it chose, fixed.
 */
export async function getChatDevice(id?: string): Promise<DeviceChoice | null> {
  const tenant = await tenantOrThrow()
  const db = getDb()
  const modules = await getEnabledModules(db, tenant.organizationId)
  if (!modules.includes("browser")) return null
  if (!id) return { value: "auto", fixed: false }
  const value = await chosenChatDevice(
    db,
    tenant.organizationId,
    tenant.userId,
    id
  )
  return value ? { value, fixed: true } : null
}

async function tenantOrThrow() {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  return tenant
}

export async function chatScope(): Promise<ChatScope & { me: string }> {
  const tenant = await tenantOrThrow()
  return {
    organizationId: tenant.organizationId,
    userId: isManager(tenant) ? null : tenant.userId,
    me: tenant.userId,
  }
}

/** B11: no provider can carry the workspace's chat, by the workspace's keys and the agent's last check. */
async function providerMissing(organizationId: string): Promise<boolean> {
  const db = getDb()
  const [routing, keys, deployment] = await Promise.all([
    getModelRouting(db, organizationId),
    listProviderKeys(db, organizationId),
    getModelProviderStatus(db),
  ])
  const own =
    routing.chat === "anthropic" &&
    keys.some((key) => key.provider === "anthropic" && key.status === "working")
  return !own && deployment !== null && deployment.provider === null
}

/**
 * What the chat needs to tell the caller who can fix a workspace that cannot chat (B11): whether they can open the
 * setup themselves, and otherwise the name of an owner or admin to ask: the owner ("owner" sorts after "admin"). And
 * whether the workspace has no AI provider: its own Anthropic key does not carry the chat, and the agent found none of
 * the deployment's providers able to answer (its last check, every quarter of an hour and on each turn). Before the
 * agent's first check nothing is known, and the chat stays open.
 */
export async function getChatSetup(): Promise<{
  manager: boolean
  admin: string
  workspace: string
  noProvider: boolean
}> {
  const tenant = await tenantOrThrow()
  const db = getDb()
  const [[workspace], [admin], noProvider] = await Promise.all([
    db
      .select({ name: schema.organization.name })
      .from(schema.organization)
      .where(eq(schema.organization.id, tenant.organizationId))
      .limit(1),
    db
      .select({ name: schema.user.name })
      .from(schema.member)
      .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
      .where(
        and(
          eq(schema.member.organizationId, tenant.organizationId),
          inArray(schema.member.role, ["owner", "admin"])
        )
      )
      .orderBy(desc(schema.member.role), asc(schema.member.createdAt))
      .limit(1),
    providerMissing(tenant.organizationId),
  ])
  return {
    noProvider,
    manager: isManager(tenant),
    admin: admin?.name ?? "",
    workspace: workspace?.name ?? "",
  }
}

const startOfMonth = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

export type HistoryPage = {
  conversations: ConversationRow[]
  totals: ConversationTotals
  channel: ChatChannel | "all"
  /** The conversations of the signed-in person: the others open by their session link. */
  own: string[]
}

export async function getHistoryPage(
  channel: ChatChannel | "all",
  now: Date = new Date()
): Promise<HistoryPage> {
  const scope = await chatScope()
  const db = getDb()
  const [rows, totals, format, t] = await Promise.all([
    listChats(db, scope, channel),
    chatTotals(db, scope, startOfMonth(now)),
    getFormatter(),
    getTranslations("Screens.B17"),
  ])
  const number = (value: number) => format.number(value)
  const cost = (micros: number) =>
    format.number(micros / 1_000_000, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    })
  const none = t("none")
  return {
    channel,
    own: rows.filter((row) => isOwn(row, scope.me)).map((row) => row.id),
    conversations: rows.map((row) => ({
      id: row.id,
      title: row.title || t("untitled"),
      channel: row.channel,
      person: row.person,
      messages: row.messages,
      tokens: row.tokens === null ? none : number(row.tokens),
      cost: row.costMicros === null ? none : cost(row.costMicros),
      last: format.relativeTime(row.updatedAt, now),
    })),
    totals: {
      conversations: number(totals.conversations),
      messages: number(totals.messages),
      tokens: number(totals.tokens),
      cost: cost(totals.costMicros),
    },
  }
}

const isOwn = (row: ChatRecord, me: string) => row.userId === me

/** The CSV of the conversations in scope, every row on the channel, for Export. */
export async function getHistoryCsv(
  channel: ChatChannel | "all"
): Promise<string> {
  const scope = await chatScope()
  const rows = await listChats(getDb(), scope, channel, 5000)
  const cell = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value)
    // A cell that a spreadsheet would read as a formula starts with a quote mark.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const lines = [
    [
      "id",
      "title",
      "channel",
      "person",
      "messages",
      "tokens",
      "cost_usd",
      "last_message",
    ],
    ...rows.map((row) => [
      row.id,
      row.title,
      row.channel,
      row.person,
      row.messages,
      row.tokens,
      row.costMicros === null ? null : (row.costMicros / 1_000_000).toFixed(4),
      row.updatedAt.toISOString(),
    ]),
  ]
  return lines.map((line) => line.map(cell).join(",")).join("\n") + "\n"
}

export type SessionLinkPage =
  | { found: false }
  | { found: true; own: boolean; owner: string; started: string; title: string }

/** A session link (B4): the conversation, when it is one of this workspace's, and whose it is. */
export async function getSessionLinkPage(id: string): Promise<SessionLinkPage> {
  const tenant = await tenantOrThrow()
  const chat = await getChat(getDb(), tenant.organizationId, id)
  if (!chat) return { found: false }
  const format = await getFormatter()
  return {
    found: true,
    own: chat.userId === tenant.userId,
    owner: chat.owner,
    title: chat.title,
    started: format.dateTime(chat.createdAt, {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }),
  }
}

export type SharedCopyPage = { copy: SharedCopy; stopped: boolean }

/** A shared copy (B14) for someone signed in to its workspace; null when the link is not one of theirs. */
export async function getSharedCopyPage(
  token: string
): Promise<SharedCopyPage | null | "signed-out"> {
  const tenant = await getSessionTenant()
  if (!tenant) return "signed-out"
  const [record, format] = await Promise.all([
    getSharedChat(getDb(), tenant.organizationId, token),
    getFormatter(),
  ])
  if (!record) return null
  return {
    stopped: record.stopped,
    copy: {
      title: record.title,
      sharedBy: record.sharedBy,
      sharedOn: format.dateTime(record.sharedOn, {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      turns: record.turns.map((turn) =>
        turn.role === "user"
          ? { role: "user", text: turn.text, files: turn.files }
          : { role: "assistant", text: turn.text }
      ),
    },
  }
}
