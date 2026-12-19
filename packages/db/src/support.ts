import { randomUUID } from "node:crypto"

import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import type { KnowledgeReader } from "./knowledge/access.ts"
import type { EmbeddingProvider } from "./knowledge/embeddings.ts"
import { type Passage, searchKnowledge } from "./knowledge/search.ts"
import { knowledgeFolder } from "./schema/knowledge.ts"
import {
  supportCase,
  supportMessage,
  supportOrder,
  supportSettings,
  type SupportChannels,
} from "./schema/support.ts"

// Customer support (K1, K2, K3). The rules an admin sets for what Eve may do for a customer alone, the orders the shop
// sends, the conversations Eve hands to a person and what that person writes back. What Eve may do for an order is
// worked out here, in one pure function, from the rules and the order as it is now, with the reason for each answer,
// so the page and Eve (the agent's part, a separate step) give the same answer. Every read and write is for one
// workspace.

export type SupportOverLimit = "escalate" | "owner"
export type TicketSystemKind = "built-in" | "email" | "webhook"
export type SupportChannelId = keyof SupportChannels
export const SUPPORT_CHANNEL_IDS = ["web", "email", "sms", "updates"] as const

export type SupportSettingsRecord = {
  refundDays: number
  refundLimitCents: number
  currency: string
  cancelBeforeShipping: boolean
  returns: boolean
  addressAfterShipping: boolean
  overLimit: SupportOverLimit
  channels: SupportChannels
  ticketSystem: TicketSystemKind
  ticketTarget: string
  /** The last test, only when it was about the system and target saved now. */
  ticketTest: { ok: boolean; at: Date } | null
  /** The knowledge folder Eve answers customers' questions from (C-14); null: none. */
  helpFolderId: string | null
}

const DEFAULTS: SupportSettingsRecord = {
  refundDays: 30,
  refundLimitCents: 10000,
  currency: "€",
  cancelBeforeShipping: true,
  returns: true,
  addressAfterShipping: false,
  overLimit: "escalate",
  channels: { web: true, email: true, sms: false, updates: false },
  ticketSystem: "built-in",
  ticketTarget: "",
  ticketTest: null,
  helpFolderId: null,
}

const testedFor = (system: TicketSystemKind, target: string) =>
  `${system}:${target}`

export async function getSupportSettings(
  db: Db,
  organizationId: string
): Promise<SupportSettingsRecord> {
  const [row] = await db
    .select()
    .from(supportSettings)
    .where(eq(supportSettings.organizationId, organizationId))
  if (!row) return { ...DEFAULTS, channels: { ...DEFAULTS.channels } }
  return {
    refundDays: row.refundDays,
    refundLimitCents: row.refundLimitCents,
    currency: row.currency,
    cancelBeforeShipping: row.cancelBeforeShipping,
    returns: row.returns,
    addressAfterShipping: row.addressAfterShipping,
    overLimit: row.overLimit,
    channels: { ...DEFAULTS.channels, ...row.channels },
    ticketSystem: row.ticketSystem,
    ticketTarget: row.ticketTarget,
    ticketTest:
      row.ticketTest &&
      row.ticketTestedAt &&
      row.ticketTestedFor === testedFor(row.ticketSystem, row.ticketTarget)
        ? { ok: row.ticketTest === "ok", at: row.ticketTestedAt }
        : null,
    helpFolderId: row.helpFolderId,
  }
}

type SupportField =
  | "refundDays"
  | "refundLimit"
  | "currency"
  | "ticketTarget"
  | "overLimit"
  | "helpFolder"

/** A field of the support settings that was not accepted, named for the page's message. */
export class SupportInputError extends Error {
  readonly field: SupportField
  constructor(field: SupportField) {
    super(`Invalid support setting: ${field}`)
    this.field = field
  }
}

/** What an admin typed: numbers and amounts as text, the way the form holds them. */
export type SupportSettingsDraft = {
  refundDays: string
  refundLimit: string
  currency: string
  cancelBeforeShipping: boolean
  returns: boolean
  addressAfterShipping: boolean
  overLimit: string
  channels: Partial<Record<string, boolean>>
  ticketSystem: string
  ticketTarget: string
  /** The folder's id, or "" for none. Left out: unchanged. */
  helpFolderId?: string
}

/** An amount typed with a point or a comma, at most two decimals, in cents; null when it is not one. */
export function parseAmount(text: string): number | null {
  const value = String(text ?? "")
    .trim()
    .replace(/\s/g, "")
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(value)
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"))
}

/** The amount in cents as the form shows it, "100.00". */
export const amountText = (cents: number) => (cents / 100).toFixed(2)

const OVER_LIMIT = ["escalate", "owner"] as const

const isTicketSystem = (value: string): value is TicketSystemKind =>
  value === "built-in" || value === "email" || value === "webhook"

/**
 * Where tickets go, checked for its system: nothing for Eve's own queue, an address for a support inbox, an https
 * address for another help desk. The target as it will be kept, or null when it does not fit.
 */
export function ticketTargetFor(
  system: TicketSystemKind,
  target: string
): string | null {
  const value = String(target ?? "").trim()
  if (system === "built-in") return ""
  if (system === "email")
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ? value.toLowerCase()
      : null
  if (value.length > 2000) return null
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password
      ? url.toString()
      : null
  } catch {
    return null
  }
}

/** Saves the support settings as a whole, after checking every field; the settings as they are now. */
export async function saveSupportSettings(
  db: Db,
  organizationId: string,
  draft: SupportSettingsDraft
): Promise<SupportSettingsRecord> {
  const days = String(draft.refundDays ?? "").trim()
  if (!/^\d{1,3}$/.test(days) || Number(days) > 365)
    throw new SupportInputError("refundDays")
  const limit = parseAmount(draft.refundLimit)
  if (limit === null) throw new SupportInputError("refundLimit")
  const currency = String(draft.currency ?? "").trim()
  if (!currency || currency.length > 3) throw new SupportInputError("currency")
  const overLimit = OVER_LIMIT.find((value) => value === draft.overLimit)
  if (!overLimit) throw new SupportInputError("overLimit")
  const system = isTicketSystem(draft.ticketSystem)
    ? draft.ticketSystem
    : "built-in"
  const target = ticketTargetFor(system, draft.ticketTarget)
  if (target === null) throw new SupportInputError("ticketTarget")
  const channels = Object.fromEntries(
    SUPPORT_CHANNEL_IDS.map((id) => [id, draft.channels?.[id] === true])
  ) as SupportChannels
  const helpFolderId =
    draft.helpFolderId === undefined
      ? undefined
      : await helpFolderFor(db, organizationId, draft.helpFolderId)
  const values = {
    refundDays: Number(days),
    refundLimitCents: limit,
    currency,
    cancelBeforeShipping: draft.cancelBeforeShipping === true,
    returns: draft.returns === true,
    addressAfterShipping: draft.addressAfterShipping === true,
    overLimit,
    channels,
    ticketSystem: system,
    ticketTarget: target,
    ...(helpFolderId === undefined ? {} : { helpFolderId }),
    updatedAt: new Date(),
  }
  await db
    .insert(supportSettings)
    .values({ organizationId, ...values })
    .onConflictDoUpdate({ target: supportSettings.organizationId, set: values })
  return getSupportSettings(db, organizationId)
}

/**
 * The help folder as it will be kept: null for none, the folder's id when it is this workspace's and every member may
 * open it. A restricted folder is refused: what customers read must be what the whole team can see.
 */
async function helpFolderFor(
  db: Db,
  organizationId: string,
  raw: string
): Promise<string | null> {
  const id = String(raw ?? "").trim()
  if (!id) return null
  const [folder] = await db
    .select({ visibility: knowledgeFolder.visibility })
    .from(knowledgeFolder)
    .where(
      and(
        eq(knowledgeFolder.id, id),
        eq(knowledgeFolder.organizationId, organizationId)
      )
    )
  if (folder?.visibility !== "workspace")
    throw new SupportInputError("helpFolder")
  return id
}

/** The folders an admin may choose as help articles: the workspace's own, open to every member, by name. */
export async function helpFolderChoices(
  db: Db,
  organizationId: string
): Promise<{ id: string; name: string }[]> {
  return db
    .select({ id: knowledgeFolder.id, name: knowledgeFolder.name })
    .from(knowledgeFolder)
    .where(
      and(
        eq(knowledgeFolder.organizationId, organizationId),
        eq(knowledgeFolder.visibility, "workspace")
      )
    )
    .orderBy(asc(knowledgeFolder.name))
}

/**
 * Passages from the workspace's help articles that answer a customer's question (C-14): only documents in the folder
 * the admin chose, and only those every member may open (a customer is never granted anything). Null when the
 * workspace chose no folder, so Eve is not offered the search at all.
 */
export async function searchCustomerHelp(
  db: Db,
  organizationId: string,
  question: string,
  embeddings: EmbeddingProvider | null
): Promise<Passage[] | null> {
  const { helpFolderId } = await getSupportSettings(db, organizationId)
  if (!helpFolderId) return null
  // A reader with no role and no grants: what is open to the whole workspace, and nothing restricted.
  const customer: KnowledgeReader = {
    organizationId,
    userId: "customer",
    role: "customer",
    dataRole: { documents: "read", wiki: "none" },
  }
  return searchKnowledge(db, customer, question, embeddings, {
    limit: 4,
    folderId: helpFolderId,
  })
}

/** Whether the workspace chose help articles for its customers. */
export async function hasCustomerHelp(
  db: Db,
  organizationId: string
): Promise<boolean> {
  return (await getSupportSettings(db, organizationId)).helpFolderId !== null
}

/** Keeps the result of a connection test, with the system and target it was about. */
export async function recordTicketTest(
  db: Db,
  organizationId: string,
  system: TicketSystemKind,
  target: string,
  ok: boolean,
  now: Date = new Date()
) {
  const values = {
    ticketTest: ok ? ("ok" as const) : ("failed" as const),
    ticketTestedAt: now,
    ticketTestedFor: testedFor(system, target),
  }
  await db
    .insert(supportSettings)
    .values({ organizationId, ...values })
    .onConflictDoUpdate({ target: supportSettings.organizationId, set: values })
}

// ---------------------------------------------------------------------------------------------------------------------
// What Eve may do for an order.

export type OrderStatus =
  "processing" | "shipped" | "delivered" | "returned" | "cancelled"
export type Verdict = "allowed" | "not-allowed" | "approval"
export type PolicyAction =
  "cancel" | "address" | "return" | "refund" | "refundAlone" | "refundFull"

/** One answer: what, yes, no or needs approval, and why (a key of Screens.K2.reason with its values). */
export type PolicyCheck = {
  action: PolicyAction
  verdict: Verdict
  reason: string
  /** Amounts in cents, dates as dates: the page writes them in the reader's language. */
  values: { amount?: number; limit?: number; days?: number; date?: Date }
}

export type PolicyRules = Pick<
  SupportSettingsRecord,
  | "refundDays"
  | "refundLimitCents"
  | "cancelBeforeShipping"
  | "returns"
  | "addressAfterShipping"
  | "overLimit"
>

export type OrderFacts = {
  status: OrderStatus
  totalCents: number
  shippedAt: Date | null
  deliveredAt: Date | null
}

const DAY = 24 * 60 * 60 * 1000

/** What Eve may do for the order now, under the rules: cancel, change the address, return, refund. */
export function checkOrder(
  rules: PolicyRules,
  order: OrderFacts,
  now: Date = new Date()
): PolicyCheck[] {
  const checks: PolicyCheck[] = []
  const { status } = order
  const closed = status === "returned" || status === "cancelled"
  const shippedAt = order.shippedAt ?? undefined

  // Cancel: only while the order is still in the warehouse.
  if (status === "processing")
    checks.push(
      rules.cancelBeforeShipping
        ? {
            action: "cancel",
            verdict: "allowed",
            reason: "cancelInWarehouse",
            values: {},
          }
        : {
            action: "cancel",
            verdict: "approval",
            reason: "cancelOff",
            values: {},
          }
    )
  else
    checks.push({
      action: "cancel",
      verdict: "not-allowed",
      reason: closed ? "closed" : "cancelShipped",
      values: { date: shippedAt },
    })

  // The delivery address: free until it ships, then only if the rules allow it.
  if (status === "processing")
    checks.push({
      action: "address",
      verdict: "allowed",
      reason: "addressInWarehouse",
      values: {},
    })
  else if (status === "shipped")
    checks.push(
      rules.addressAfterShipping
        ? {
            action: "address",
            verdict: "allowed",
            reason: "addressAfterOn",
            values: {},
          }
        : {
            action: "address",
            verdict: "not-allowed",
            reason: "addressShipped",
            values: {},
          }
    )
  else
    checks.push({
      action: "address",
      verdict: "not-allowed",
      reason: closed ? "closed" : "addressDelivered",
      values: {},
    })

  // A return: within the window after delivery (or before delivery, once shipped).
  const windowEnds = order.deliveredAt
    ? new Date(order.deliveredAt.getTime() + rules.refundDays * DAY)
    : undefined
  const pastWindow = !!windowEnds && now.getTime() > windowEnds.getTime()
  let returnable = false
  if (closed)
    checks.push({
      action: "return",
      verdict: "not-allowed",
      reason: "closed",
      values: {},
    })
  else if (status === "processing")
    checks.push({
      action: "return",
      verdict: "not-allowed",
      reason: "returnNotShipped",
      values: {},
    })
  else if (pastWindow)
    checks.push({
      action: "return",
      verdict: "not-allowed",
      reason: "returnWindowClosed",
      values: { days: rules.refundDays, date: windowEnds },
    })
  else if (!rules.returns)
    checks.push({
      action: "return",
      verdict: "approval",
      reason: "returnOff",
      values: {},
    })
  else {
    returnable = true
    checks.push({
      action: "return",
      verdict: "allowed",
      reason: windowEnds ? "returnInWindow" : "returnNotDelivered",
      values: { days: rules.refundDays, date: windowEnds },
    })
  }

  // A refund: once the order comes back or is cancelled; alone up to the limit, above it someone decides.
  const decides = rules.overLimit === "owner" ? "refundOwner" : "refundTeam"
  const amount = order.totalCents
  const limit = rules.refundLimitCents
  if (closed)
    checks.push({
      action: "refund",
      verdict: "not-allowed",
      reason: "refundDone",
      values: { amount },
    })
  else if (!returnable && status !== "processing")
    checks.push({
      action: "refund",
      verdict: "not-allowed",
      reason: "refundNoReturn",
      values: { amount },
    })
  else if (amount <= limit)
    checks.push({
      action: "refund",
      verdict: "allowed",
      reason: "refundBelowLimit",
      values: { amount, limit },
    })
  else {
    if (limit > 0)
      checks.push({
        action: "refundAlone",
        verdict: "allowed",
        reason: "refundUpToLimit",
        values: { amount: limit, limit },
      })
    checks.push({
      action: "refundFull",
      verdict: "approval",
      reason: decides,
      values: { amount, limit },
    })
  }
  return checks
}

/** The two answers the orders table shows: cancel and return. */
export function orderVerdicts(
  rules: PolicyRules,
  order: OrderFacts,
  now: Date = new Date()
): { cancel: Verdict; ret: Verdict } {
  const checks = checkOrder(rules, order, now)
  return {
    cancel: checks.find((c) => c.action === "cancel")!.verdict,
    ret: checks.find((c) => c.action === "return")!.verdict,
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Orders and customers.

export type SupportOrderRecord = {
  number: string
  customerName: string
  customerEmail: string
  items: string
  totalCents: number
  status: OrderStatus
  placedAt: Date
  shippedAt: Date | null
  deliveredAt: Date | null
}

/** Adds an order, or updates the one with the same number: the store's part (seeds and tests here). */
export async function putSupportOrder(
  db: Db,
  organizationId: string,
  order: SupportOrderRecord
) {
  const values = {
    ...order,
    customerEmail: order.customerEmail.trim().toLowerCase(),
  }
  const [before] = await db
    .select({ status: supportOrder.status })
    .from(supportOrder)
    .where(
      and(
        eq(supportOrder.organizationId, organizationId),
        eq(supportOrder.number, order.number)
      )
    )
  await db
    .insert(supportOrder)
    .values({ id: randomUUID(), organizationId, ...values })
    .onConflictDoUpdate({
      target: [supportOrder.organizationId, supportOrder.number],
      set: values,
    })
  // I9: an order that has just shipped tells the customer, in their open chat about it, when updates are on (K3).
  if (order.status === "shipped" && before?.status !== "shipped") {
    const { sendOrderUpdate, orderShippedText } =
      await import("./customer-chat.ts")
    await sendOrderUpdate(db, organizationId, order.number, orderShippedText)
  }
}

export type SupportCustomer = {
  name: string
  email: string
  since: Date
  spentCents: number
  openCases: number
  /** The orders their open conversations are about, the longest waiting first. */
  openOrders: string[]
  orders: SupportOrderRecord[]
}

/**
 * The customer an email or an order number points to, with their orders (latest first), what they spent (returned and
 * cancelled orders aside) and their open conversations; null when nothing matches.
 */
export async function findSupportCustomer(
  db: Db,
  organizationId: string,
  query: string
): Promise<SupportCustomer | null> {
  const text = String(query ?? "")
    .trim()
    .slice(0, 254)
  if (!text) return null
  let email = text.toLowerCase()
  if (!text.includes("@")) {
    const [order] = await db
      .select({ email: supportOrder.customerEmail })
      .from(supportOrder)
      .where(
        and(
          eq(supportOrder.organizationId, organizationId),
          eq(supportOrder.number, text.replace(/^#/, ""))
        )
      )
    if (!order) return null
    email = order.email
  }
  const orders = await db
    .select({
      number: supportOrder.number,
      customerName: supportOrder.customerName,
      customerEmail: supportOrder.customerEmail,
      items: supportOrder.items,
      totalCents: supportOrder.totalCents,
      status: supportOrder.status,
      placedAt: supportOrder.placedAt,
      shippedAt: supportOrder.shippedAt,
      deliveredAt: supportOrder.deliveredAt,
    })
    .from(supportOrder)
    .where(
      and(
        eq(supportOrder.organizationId, organizationId),
        eq(supportOrder.customerEmail, email)
      )
    )
    .orderBy(desc(supportOrder.placedAt))
  const [cases] = await db
    .select({
      open: sql<number>`count(*) filter (where ${supportCase.status} <> 'resolved')`,
      name: sql<string | null>`max(${supportCase.customerName})`,
      first: sql<Date | null>`min(${supportCase.createdAt})`,
    })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.customerEmail, email)
      )
    )
  if (!orders.length && !cases?.name) return null
  const open = await db
    .select({ order: supportCase.orderNumber })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.customerEmail, email),
        ne(supportCase.status, "resolved")
      )
    )
    .orderBy(asc(supportCase.createdAt))
  const firstCase = cases?.first ? new Date(cases.first) : undefined
  const firstOrder = orders.at(-1)?.placedAt
  return {
    name: orders[0]?.customerName ?? cases?.name ?? email,
    email,
    since:
      firstOrder && firstCase
        ? firstOrder < firstCase
          ? firstOrder
          : firstCase
        : (firstOrder ?? firstCase ?? new Date()),
    spentCents: orders
      .filter((o) => o.status !== "returned" && o.status !== "cancelled")
      .reduce((sum, o) => sum + o.totalCents, 0),
    openCases: Number(cases?.open ?? 0),
    openOrders: open.flatMap((c) => (c.order ? [c.order] : [])),
    orders,
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Conversations.

export type SupportCaseStatus = "eve" | "escalated" | "specialist" | "resolved"
export type SupportCaseChannel = "web" | "email" | "sms"

export type SupportCaseRecord = {
  id: string
  customerName: string
  customerEmail: string
  topic: string
  channel: SupportCaseChannel
  orderNumber: string | null
  status: SupportCaseStatus
  escalation: string | null
  takeoverBy: string | null
  createdAt: Date
  escalatedAt: Date | null
  resolvedAt: Date | null
}

export type SupportMessageRecord = {
  id: string
  from: "customer" | "eve" | "specialist"
  author: string
  text: string
  createdAt: Date
}

const caseColumns = {
  id: supportCase.id,
  customerName: supportCase.customerName,
  customerEmail: supportCase.customerEmail,
  topic: supportCase.topic,
  channel: supportCase.channel,
  orderNumber: supportCase.orderNumber,
  status: supportCase.status,
  escalation: supportCase.escalation,
  takeoverBy: supportCase.takeoverBy,
  createdAt: supportCase.createdAt,
  escalatedAt: supportCase.escalatedAt,
  resolvedAt: supportCase.resolvedAt,
}

const STATUS_ORDER = sql`case ${supportCase.status} when 'escalated' then 0 when 'specialist' then 1 else 2 end`

/**
 * The conversations of the queue: open ones that need a person first, then those a person holds, then those Eve is
 * still answering, each the longest wait first; or the resolved ones, the latest first.
 */
export async function listSupportCases(
  db: Db,
  organizationId: string,
  view: "open" | "resolved" = "open",
  limit = 100
): Promise<SupportCaseRecord[]> {
  const base = db.select(caseColumns).from(supportCase).$dynamic()
  if (view === "resolved")
    return base
      .where(
        and(
          eq(supportCase.organizationId, organizationId),
          eq(supportCase.status, "resolved")
        )
      )
      .orderBy(desc(supportCase.resolvedAt))
      .limit(limit)
  return base
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        ne(supportCase.status, "resolved")
      )
    )
    .orderBy(
      STATUS_ORDER,
      asc(sql`coalesce(${supportCase.escalatedAt}, ${supportCase.createdAt})`)
    )
    .limit(limit)
}

/** A conversation with its messages, oldest first; null when it is not in this workspace. */
export async function getSupportCase(
  db: Db,
  organizationId: string,
  id: string
): Promise<(SupportCaseRecord & { messages: SupportMessageRecord[] }) | null> {
  const [found] = await db
    .select(caseColumns)
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.id, id)
      )
    )
  if (!found) return null
  const messages = await db
    .select({
      id: supportMessage.id,
      from: supportMessage.from,
      author: supportMessage.author,
      text: supportMessage.text,
      createdAt: supportMessage.createdAt,
    })
    .from(supportMessage)
    .where(eq(supportMessage.caseId, id))
    .orderBy(asc(supportMessage.createdAt))
  return { ...found, messages }
}

/**
 * Opens a conversation with the customer's first message: the channel's part (the agent step); seeds and tests here.
 * Its id.
 */
export async function openSupportCase(
  db: Db,
  organizationId: string,
  input: {
    customerName: string
    customerEmail: string
    topic: string
    channel: SupportCaseChannel
    orderNumber?: string
    messages: { from: "customer" | "eve"; text: string; at?: Date }[]
    at?: Date
  }
): Promise<string> {
  const id = randomUUID()
  await db.insert(supportCase).values({
    id,
    organizationId,
    customerName: input.customerName,
    customerEmail: input.customerEmail.trim().toLowerCase(),
    topic: input.topic,
    channel: input.channel,
    orderNumber: input.orderNumber ?? null,
    createdAt: input.at ?? new Date(),
  })
  if (input.messages.length)
    await db.insert(supportMessage).values(
      input.messages.map((m) => ({
        id: randomUUID(),
        organizationId,
        caseId: id,
        from: m.from,
        author: m.from === "eve" ? "Eve" : input.customerName,
        text: m.text,
        createdAt: m.at ?? new Date(),
      }))
    )
  return id
}

/** Eve hands an open conversation to a person, saying why. False when it is not open in this workspace. */
export async function escalateSupportCase(
  db: Db,
  organizationId: string,
  id: string,
  reason: string,
  now: Date = new Date()
): Promise<boolean> {
  const changed = await db
    .update(supportCase)
    .set({ status: "escalated", escalation: reason.trim(), escalatedAt: now })
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.id, id),
        inArray(supportCase.status, ["eve", "escalated"])
      )
    )
    .returning({ id: supportCase.id })
  return changed.length > 0
}

export type TakeoverResult = "ok" | "notFound" | "taken" | "resolved"

/**
 * A person takes a conversation over (Eve stays silent and it is theirs) or gives it back to Eve. Nobody takes over a
 * conversation another person holds, and only its holder gives it back.
 */
export async function setSupportTakeover(
  db: Db,
  organizationId: string,
  id: string,
  userId: string,
  on: boolean
): Promise<TakeoverResult> {
  const [found] = await db
    .select({ status: supportCase.status, takeoverBy: supportCase.takeoverBy })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.id, id)
      )
    )
  if (!found) return "notFound"
  if (found.status === "resolved") return "resolved"
  if (found.takeoverBy && found.takeoverBy !== userId) return "taken"
  await db
    .update(supportCase)
    .set(
      on
        ? { status: "specialist", takeoverBy: userId, takeoverAt: new Date() }
        : { status: "eve", takeoverBy: null, takeoverAt: null }
    )
    .where(eq(supportCase.id, id))
  return "ok"
}

export type ReplyResult = "ok" | "notFound" | "notYours" | "empty"

/**
 * A person's reply, word for word, under their name: only on a conversation they took over. Sending it on the
 * customer's channel is the channel's part (the agent step).
 */
export async function replyToSupportCase(
  db: Db,
  organizationId: string,
  id: string,
  userId: string,
  author: string,
  text: string,
  now: Date = new Date()
): Promise<ReplyResult> {
  const body = String(text ?? "")
    .trim()
    .slice(0, 5000)
  if (!body) return "empty"
  const [found] = await db
    .select({ status: supportCase.status, takeoverBy: supportCase.takeoverBy })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.id, id)
      )
    )
  if (!found) return "notFound"
  if (found.status !== "specialist" || found.takeoverBy !== userId)
    return "notYours"
  await db.insert(supportMessage).values({
    id: randomUUID(),
    organizationId,
    caseId: id,
    from: "specialist",
    author,
    userId,
    text: body,
    createdAt: now,
  })
  return "ok"
}

/** Resolves an open conversation; false when it is not one in this workspace, or another person holds it. */
export async function resolveSupportCase(
  db: Db,
  organizationId: string,
  id: string,
  userId: string,
  now: Date = new Date()
): Promise<boolean> {
  const [found] = await db
    .select({ status: supportCase.status, takeoverBy: supportCase.takeoverBy })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.id, id)
      )
    )
  if (!found || found.status === "resolved") return false
  if (found.takeoverBy && found.takeoverBy !== userId) return false
  await db
    .update(supportCase)
    .set({
      status: "resolved",
      takeoverBy: null,
      resolvedAt: now,
      resolvedBy: userId,
    })
    .where(eq(supportCase.id, id))
  return true
}
