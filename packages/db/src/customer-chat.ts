import { createHash, randomBytes, randomUUID } from "node:crypto"

import { and, asc, count, eq, gte, inArray, isNotNull, ne } from "drizzle-orm"

import type { Db } from "./client.ts"
import { getEnabledModules } from "./modules.ts"
import { organization } from "./schema/auth.ts"
import {
  type SupportMessageCard,
  supportCase,
  supportMessage,
  supportOrder,
} from "./schema/support.ts"
import {
  checkOrder,
  getSupportSettings,
  type PolicyCheck,
  type SupportOrderRecord,
} from "./support.ts"

// The customer's own chat with the business (I9). A customer of a workspace opens it from the business's public page
// (the workspace's address), says who they are and writes; the conversation is a support case (K1) on the web channel,
// and only the browser that started it can read or write it, by a secret it keeps (stored here as its hash). Eve speaks
// for the business in it until a person of the workspace takes it over; their replies, word for word, show up for the
// customer. A customer reads an order only when the email they gave is the order's: an order number alone opens
// nothing.

/** How many conversations a workspace's public chat opens in an hour, and how many messages one takes in ten minutes. */
export const CUSTOMER_CHAT_LIMITS = { casesPerHour: 60, messagesPer10Min: 20 }

const hash = (secret: string) =>
  createHash("sha256").update(secret).digest("base64url")

export type CustomerChatPlace = {
  organizationId: string
  business: string
  /** The chat is on: the support module is on and the web channel of the support rules (K3) too. */
  open: boolean
  /** Order updates sent unasked (K3), for this workspace. */
  updates: boolean
}

/** The workspace behind a public chat address, or null when there is none. */
export async function customerChatPlace(
  db: Db,
  slug: string
): Promise<CustomerChatPlace | null> {
  const [org] = await db
    .select({ id: organization.id, name: organization.name })
    .from(organization)
    .where(eq(organization.slug, String(slug ?? "").slice(0, 80)))
    .limit(1)
  if (!org) return null
  const [modules, settings] = await Promise.all([
    getEnabledModules(db, org.id),
    getSupportSettings(db, org.id),
  ])
  return {
    organizationId: org.id,
    business: org.name,
    open: modules.includes("support") && settings.channels.web,
    updates: modules.includes("support") && settings.channels.updates,
  }
}

export type CustomerChatStart =
  | { ok: true; caseId: string; secret: string }
  | { ok: false; reason: "busy" | "invalid" }

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/

/** Opens a conversation with the customer's first message; the secret goes to their browser, never stored. */
export async function startCustomerChat(
  db: Db,
  organizationId: string,
  input: { name: string; email: string; text: string },
  now: Date = new Date()
): Promise<CustomerChatStart> {
  const name = String(input.name ?? "")
    .trim()
    .slice(0, 80)
  const email = String(input.email ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 254)
  const text = String(input.text ?? "")
    .trim()
    .slice(0, 2000)
  if (!name || !EMAIL.test(email) || !text)
    return { ok: false, reason: "invalid" }
  const [recent] = await db
    .select({ n: count() })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        isNotNull(supportCase.accessHash),
        gte(supportCase.createdAt, new Date(now.getTime() - 3_600_000))
      )
    )
  if ((recent?.n ?? 0) >= CUSTOMER_CHAT_LIMITS.casesPerHour)
    return { ok: false, reason: "busy" }
  const caseId = randomUUID()
  const secret = randomBytes(24).toString("base64url")
  await db.insert(supportCase).values({
    id: caseId,
    organizationId,
    customerName: name,
    customerEmail: email,
    topic: text.slice(0, 120),
    channel: "web",
    accessHash: hash(secret),
    createdAt: now,
  })
  await db.insert(supportMessage).values({
    id: randomUUID(),
    organizationId,
    caseId,
    from: "customer",
    author: name,
    text,
    createdAt: now,
  })
  return { ok: true, caseId, secret }
}

export type CustomerChatMessage = {
  id: string
  from: "customer" | "eve" | "specialist"
  author: string
  text: string
  card: SupportMessageCard | null
  at: Date
}

export type CustomerChat = {
  caseId: string
  organizationId: string
  business: string
  customerName: string
  customerEmail: string
  status: "eve" | "escalated" | "specialist" | "resolved"
  takeoverAt: Date | null
  messages: CustomerChatMessage[]
}

/** The conversation, for the browser holding its secret; null for anyone else. */
export async function readCustomerChat(
  db: Db,
  caseId: string,
  secret: string
): Promise<CustomerChat | null> {
  if (!caseId || !secret) return null
  const [found] = await db
    .select({
      caseId: supportCase.id,
      organizationId: supportCase.organizationId,
      business: organization.name,
      customerName: supportCase.customerName,
      customerEmail: supportCase.customerEmail,
      status: supportCase.status,
      takeoverAt: supportCase.takeoverAt,
      accessHash: supportCase.accessHash,
    })
    .from(supportCase)
    .innerJoin(organization, eq(organization.id, supportCase.organizationId))
    .where(eq(supportCase.id, String(caseId).slice(0, 64)))
    .limit(1)
  if (!found?.accessHash || found.accessHash !== hash(String(secret)))
    return null
  const messages = await db
    .select({
      id: supportMessage.id,
      from: supportMessage.from,
      author: supportMessage.author,
      text: supportMessage.text,
      card: supportMessage.card,
      at: supportMessage.createdAt,
    })
    .from(supportMessage)
    .where(eq(supportMessage.caseId, found.caseId))
    .orderBy(asc(supportMessage.createdAt))
  const { accessHash: _, ...chat } = found
  return { ...chat, messages }
}

/**
 * The customer's next message. "eve": Eve answers it; "person": a person holds the conversation (or it waits for one),
 * so Eve stays silent; "busy" over the limit; "closed" when it was resolved.
 */
export async function addCustomerMessage(
  db: Db,
  chat: Pick<
    CustomerChat,
    "caseId" | "organizationId" | "customerName" | "status"
  >,
  text: string,
  now: Date = new Date()
): Promise<"eve" | "person" | "busy" | "closed" | "invalid"> {
  const body = String(text ?? "")
    .trim()
    .slice(0, 2000)
  if (!body) return "invalid"
  if (chat.status === "resolved") return "closed"
  const [recent] = await db
    .select({ n: count() })
    .from(supportMessage)
    .where(
      and(
        eq(supportMessage.caseId, chat.caseId),
        eq(supportMessage.from, "customer"),
        gte(supportMessage.createdAt, new Date(now.getTime() - 600_000))
      )
    )
  if ((recent?.n ?? 0) >= CUSTOMER_CHAT_LIMITS.messagesPer10Min) return "busy"
  await db.insert(supportMessage).values({
    id: randomUUID(),
    organizationId: chat.organizationId,
    caseId: chat.caseId,
    from: "customer",
    author: chat.customerName,
    text: body,
    createdAt: now,
  })
  return chat.status === "eve" ? "eve" : "person"
}

/** What Eve says in the conversation, under the business's name, with an order card when it shows one. */
export async function addEveMessage(
  db: Db,
  organizationId: string,
  caseId: string,
  text: string,
  card: SupportMessageCard | null = null,
  now: Date = new Date()
): Promise<void> {
  const body = String(text ?? "")
    .trim()
    .slice(0, 5000)
  if (!body) return
  await db.insert(supportMessage).values({
    id: randomUUID(),
    organizationId,
    caseId,
    from: "eve",
    author: "Eve",
    text: body,
    card,
    createdAt: now,
  })
}

/** Where a conversation stands and who it is with, for Eve before it answers (the agent reads it by case id). */
export async function customerCaseFacts(
  db: Db,
  caseId: string
): Promise<{
  organizationId: string
  business: string
  customerName: string
  customerEmail: string
  status: CustomerChat["status"]
} | null> {
  const [found] = await db
    .select({
      organizationId: supportCase.organizationId,
      business: organization.name,
      customerName: supportCase.customerName,
      customerEmail: supportCase.customerEmail,
      status: supportCase.status,
    })
    .from(supportCase)
    .innerJoin(organization, eq(organization.id, supportCase.organizationId))
    .where(eq(supportCase.id, caseId))
    .limit(1)
  return found ?? null
}

/** The order a conversation is about, once the customer proved it is theirs: its updates come to this conversation. */
export async function setCustomerCaseOrder(
  db: Db,
  caseId: string,
  number: string
): Promise<void> {
  await db
    .update(supportCase)
    .set({ orderNumber: number })
    .where(eq(supportCase.id, caseId))
}

export type CustomerOrder = SupportOrderRecord & { checks: PolicyCheck[] }

/**
 * An order of the customer, with what Eve may do for it under the rules (K3): only when the email the customer gave is
 * the order's. Null for an order of anyone else, exactly as for an order that does not exist.
 */
export async function customerOrder(
  db: Db,
  organizationId: string,
  customerEmail: string,
  number: string,
  now: Date = new Date()
): Promise<CustomerOrder | null> {
  const [order] = await db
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
        eq(
          supportOrder.number,
          String(number ?? "")
            .trim()
            .replace(/^#/, "")
            .slice(0, 40)
        ),
        eq(supportOrder.customerEmail, customerEmail.trim().toLowerCase())
      )
    )
    .limit(1)
  if (!order) return null
  const rules = await getSupportSettings(db, organizationId)
  return { ...order, checks: checkOrder(rules, order, now) }
}

/** Every order of the customer, latest first, numbers and status only: for "which order?" */
export async function customerOrders(
  db: Db,
  organizationId: string,
  customerEmail: string
): Promise<
  { number: string; status: SupportOrderRecord["status"]; placedAt: Date }[]
> {
  const rows = await db
    .select({
      number: supportOrder.number,
      status: supportOrder.status,
      placedAt: supportOrder.placedAt,
    })
    .from(supportOrder)
    .where(
      and(
        eq(supportOrder.organizationId, organizationId),
        eq(supportOrder.customerEmail, customerEmail.trim().toLowerCase())
      )
    )
  return rows
    .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
    .slice(0, 10)
}

/**
 * The order update Eve sends unasked (I9): when an order has shipped, into each open web conversation about it (one
 * where the customer gave the order's number and its email), once. Returns the conversations it went to. Off unless the rules (K3) turn order updates on.
 */
export async function sendOrderUpdate(
  db: Db,
  organizationId: string,
  number: string,
  text: (order: SupportOrderRecord) => string,
  now: Date = new Date()
): Promise<string[]> {
  const [settings, modules] = await Promise.all([
    getSupportSettings(db, organizationId),
    getEnabledModules(db, organizationId),
  ])
  if (!settings.channels.updates || !modules.includes("support")) return []
  const [order] = await db
    .select()
    .from(supportOrder)
    .where(
      and(
        eq(supportOrder.organizationId, organizationId),
        eq(supportOrder.number, number)
      )
    )
    .limit(1)
  if (!order || order.status !== "shipped") return []
  const cases = await db
    .select({ id: supportCase.id })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, organizationId),
        eq(supportCase.customerEmail, order.customerEmail),
        eq(supportCase.orderNumber, order.number),
        eq(supportCase.channel, "web"),
        isNotNull(supportCase.accessHash),
        ne(supportCase.status, "resolved")
      )
    )
  if (!cases.length) return []
  // Once per conversation and order: a card for this order already there means it was sent.
  const sent = await db
    .select({ caseId: supportMessage.caseId, card: supportMessage.card })
    .from(supportMessage)
    .where(
      and(
        inArray(
          supportMessage.caseId,
          cases.map((c) => c.id)
        ),
        isNotNull(supportMessage.card)
      )
    )
  const card: SupportMessageCard = {
    order: order.number,
    status: "shipped",
    items: order.items,
    at: order.shippedAt?.toISOString() ?? null,
  }
  const to = cases
    .map((c) => c.id)
    .filter(
      (id) =>
        !sent.some(
          (row) =>
            row.caseId === id &&
            row.card?.order === order.number &&
            row.card.status === "shipped"
        )
    )
  for (const caseId of to)
    await addEveMessage(db, organizationId, caseId, text(order), card, now)
  return to
}

/** The words of the order update, under the card that carries the facts. */
export function orderShippedText(order: SupportOrderRecord): string {
  const first = order.customerName.trim().split(/\s+/)[0]
  return `${first ? `Hi ${first}, good` : "Good"} news: your order is on its way.`
}
