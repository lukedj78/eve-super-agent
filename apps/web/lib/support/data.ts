import "server-only"

import {
  amountText,
  checkOrder,
  findSupportCustomer,
  getDb,
  getEnabledModules,
  getSupportCase,
  getSupportSettings,
  helpFolderChoices,
  listSupportCases,
  orderVerdicts,
  schema,
  SUPPORT_CHANNEL_IDS,
  type PolicyCheck,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { getFormatter, getTranslations } from "next-intl/server"

import { isManager } from "@/lib/admin/audit"
import { getSessionTenant, getSessionWorkspace } from "@/lib/session"
import type {
  SupportCase,
  SupportConversation,
} from "@/components/screens/support/k1-support-console"
import type { CustomerRecord } from "@/components/screens/support/k2-customer-record"
import type {
  HelpFolder,
  SupportChannel,
  SupportPolicy,
  TicketSystem,
} from "@/components/screens/support/k3-support-settings"

// The support pages as they need them: the console (K1) with the queue and the open conversation, the customer record
// (K2) with Eve's answer for each order and why, and the settings (K3). K1 and K2 are for everyone in the workspace once
// the Customer support module is on; K3 for owners and admins. Times and amounts are written in the reader's language.

type Off = { off: true; manager: boolean }

async function tenantWithModule() {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const modules = await getEnabledModules(getDb(), tenant.organizationId)
  return { tenant, on: modules.includes("support") }
}

const MINUTE = 60_000

export type SupportConsolePage =
  | Off
  | {
      off: false
      cases: SupportCase[]
      conversation?: SupportConversation
      takeover: boolean
      resolved: boolean
    }

export async function getSupportConsolePage(
  caseId: string | undefined,
  resolved: boolean,
  now: Date = new Date()
): Promise<SupportConsolePage> {
  const { tenant, on } = await tenantWithModule()
  if (!on) return { off: true, manager: isManager(tenant) }
  const db = getDb()
  const [t, format, rows] = await Promise.all([
    getTranslations("Screens.K1"),
    getFormatter(),
    listSupportCases(db, tenant.organizationId, resolved ? "resolved" : "open"),
  ])
  const since = (date: Date) => {
    const minutes = Math.max(
      1,
      Math.round((now.getTime() - date.getTime()) / MINUTE)
    )
    if (minutes < 60) return t("duration.minutes", { count: minutes })
    if (minutes < 48 * 60)
      return t("duration.hours", { count: Math.round(minutes / 60) })
    return t("duration.days", { count: Math.round(minutes / (24 * 60)) })
  }
  const cases: SupportCase[] = rows.map((c) => ({
    id: c.id,
    customer: c.customerName,
    email: c.customerEmail,
    topic: c.topic,
    waiting: since(
      resolved ? (c.resolvedAt ?? c.createdAt) : (c.escalatedAt ?? c.createdAt)
    ),
    channel: t(`channel.${c.channel}`),
    order: c.orderNumber ?? undefined,
    status: c.status,
  }))
  const chosen =
    caseId && rows.some((c) => c.id === caseId) ? caseId : rows[0]?.id
  const found = chosen
    ? await getSupportCase(db, tenant.organizationId, chosen)
    : null
  let conversation: SupportConversation | undefined
  let takeover = false
  if (found) {
    const time = (date: Date) =>
      format.dateTime(date, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
    let heldBy: string | undefined
    if (found.takeoverBy && found.takeoverBy !== tenant.userId) {
      const [holder] = await db
        .select({ name: schema.user.name })
        .from(schema.user)
        .where(eq(schema.user.id, found.takeoverBy))
      heldBy = holder?.name ?? t("someone")
    }
    takeover =
      found.status === "specialist" && found.takeoverBy === tenant.userId
    conversation = {
      caseId: found.id,
      escalation: found.escalation ?? undefined,
      heldBy,
      resolvedOn: found.resolvedAt
        ? format.dateTime(found.resolvedAt, {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })
        : undefined,
      messages: found.messages.map((m) => ({
        id: m.id,
        from: m.from,
        name: m.from === "eve" ? t("eve") : m.author,
        time: time(m.createdAt),
        text: m.text,
      })),
    }
  }
  return { off: false, cases, conversation, takeover, resolved }
}

export type CustomerRecordPage =
  Off | { off: false; query: string; record?: CustomerRecord }

export async function getCustomerRecordPage(
  query: string,
  order: string | undefined,
  now: Date = new Date()
): Promise<CustomerRecordPage> {
  const { tenant, on } = await tenantWithModule()
  if (!on) return { off: true, manager: isManager(tenant) }
  const text = query.trim().slice(0, 254)
  if (!text) return { off: false, query: "" }
  const db = getDb()
  const [customer, rules, t, format] = await Promise.all([
    findSupportCustomer(db, tenant.organizationId, text),
    getSupportSettings(db, tenant.organizationId),
    getTranslations("Screens.K2"),
    getFormatter(),
  ])
  if (!customer) return { off: false, query: text }
  const money = (cents: number) =>
    rules.currency === "€" || rules.currency === "$" || rules.currency === "£"
      ? `${rules.currency}${amountText(cents)}`
      : `${amountText(cents)} ${rules.currency}`
  const day = (date: Date) =>
    format.dateTime(date, {
      day: "numeric",
      month: "short",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  // The order asked for, else the one searched by number, else the one an open conversation is about, else the latest.
  const has = (number?: string) =>
    number && customer.orders.some((o) => o.number === number)
      ? number
      : undefined
  const selectedNumber =
    has(order) ??
    has(text.replace(/^#/, "")) ??
    customer.openOrders.map(has).find(Boolean) ??
    customer.orders[0]?.number
  const selected = customer.orders.find((o) => o.number === selectedNumber)
  const words = (check: PolicyCheck, i: number) => ({
    id: `${check.action}-${i}`,
    action: t(`check.${check.action}`, {
      amount: money(check.values.amount ?? 0),
    }),
    verdict: check.verdict,
    reason: t(`reason.${check.reason}`, {
      amount: money(check.values.amount ?? 0),
      limit: money(check.values.limit ?? 0),
      days: check.values.days ?? 0,
      date: check.values.date ? day(check.values.date) : "",
    }),
  })
  return {
    off: false,
    query: text,
    record: {
      name: customer.name,
      email: customer.email,
      since: format.dateTime(customer.since, {
        month: "long",
        year: "numeric",
      }),
      figures: {
        orders: String(customer.orders.length),
        spent: money(customer.spentCents),
        open: String(customer.openCases),
      },
      orders: customer.orders.map((o) => ({
        number: o.number,
        date: day(o.placedAt),
        items: o.items,
        total: money(o.totalCents),
        status: o.status,
        ...orderVerdicts(rules, o, now),
      })),
      selected: selected?.number ?? "",
      checks: selected ? checkOrder(rules, selected, now).map(words) : [],
    },
  }
}

export type SupportSettingsPage = {
  policy: SupportPolicy
  helpFolders: HelpFolder[]
  channels: SupportChannel[]
  tickets: TicketSystem
}

/** The settings page (K3); null for anyone but owners and admins. */
export async function getSupportSettingsPage(): Promise<SupportSettingsPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant || !isManager(tenant)) return null
  const [settings, helpFolders, t, format, workspace] = await Promise.all([
    getSupportSettings(getDb(), tenant.organizationId),
    helpFolderChoices(getDb(), tenant.organizationId),
    getTranslations("Screens.K3"),
    getFormatter(),
    getSessionWorkspace(),
  ])
  return {
    policy: {
      refundDays: String(settings.refundDays),
      refundLimit: amountText(settings.refundLimitCents),
      currency: settings.currency,
      cancelBeforeShipping: settings.cancelBeforeShipping,
      returns: settings.returns,
      addressAfterShipping: settings.addressAfterShipping,
      overLimit: settings.overLimit,
      helpFolder: settings.helpFolderId ?? "none",
    },
    helpFolders,
    channels: SUPPORT_CHANNEL_IDS.map((id) => ({
      id,
      name: t(`channel.${id}.name`),
      // Web chat says where the customers' chat is (I9): the workspace's public page.
      detail:
        id === "web" && workspace?.slug
          ? t("channel.web.address", { address: `/help/${workspace.slug}` })
          : t(`channel.${id}.detail`),
      on: settings.channels[id],
    })),
    tickets: {
      system: settings.ticketSystem,
      target: settings.ticketTarget,
      test: settings.ticketTest
        ? settings.ticketTest.ok
          ? "ok"
          : "failed"
        : undefined,
      testedAt: settings.ticketTest
        ? format.dateTime(settings.ticketTest.at, {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })
        : undefined,
    },
  }
}
