import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto"

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
} from "drizzle-orm"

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
// customer. A customer reads an order only when the email they gave is the order's and they proved it with a code sent
// to it: an order number, or an order number and someone else's email, opens nothing.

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
  email: CustomerEmailCheck
  messages: CustomerChatMessage[]
}

/**
 * Where the proof of the customer's email stands: "none" until Eve needs it, "asked" once she does (the page offers a
 * code), "sent" while a code works, "verified" for good. `resendAt`: when another code may be asked for.
 */
export type CustomerEmailCheck = {
  state: "none" | "asked" | "sent" | "verified"
  expiresAt: Date | null
  resendAt: Date | null
}

/** A code works ten minutes and five wrong tries; another may be asked for after 45 seconds, five a conversation. */
export const CUSTOMER_EMAIL_CHECK = {
  minutes: 10,
  tries: 5,
  resendSeconds: 45,
  sends: 5,
}

type EmailCheckRow = {
  emailVerifiedAt: Date | null
  emailCheckAskedAt: Date | null
  emailCodeHash: string | null
  emailCodeExpiresAt: Date | null
  emailCodeSentAt: Date | null
  emailCodeSends: number
  emailCodeTries: number
}

const emailCheckColumns = {
  emailVerifiedAt: supportCase.emailVerifiedAt,
  emailCheckAskedAt: supportCase.emailCheckAskedAt,
  emailCodeHash: supportCase.emailCodeHash,
  emailCodeExpiresAt: supportCase.emailCodeExpiresAt,
  emailCodeSentAt: supportCase.emailCodeSentAt,
  emailCodeSends: supportCase.emailCodeSends,
  emailCodeTries: supportCase.emailCodeTries,
}

function emailCheckOf(row: EmailCheckRow, now: Date): CustomerEmailCheck {
  if (row.emailVerifiedAt)
    return { state: "verified", expiresAt: null, resendAt: null }
  const resendAt =
    row.emailCodeSends >= CUSTOMER_EMAIL_CHECK.sends
      ? null
      : row.emailCodeSentAt
        ? new Date(
            row.emailCodeSentAt.getTime() +
              CUSTOMER_EMAIL_CHECK.resendSeconds * 1000
          )
        : now
  const working =
    row.emailCodeHash &&
    row.emailCodeExpiresAt &&
    row.emailCodeExpiresAt > now &&
    row.emailCodeTries < CUSTOMER_EMAIL_CHECK.tries
  if (working)
    return { state: "sent", expiresAt: row.emailCodeExpiresAt, resendAt }
  return {
    state: row.emailCheckAskedAt || row.emailCodeSentAt ? "asked" : "none",
    expiresAt: null,
    resendAt,
  }
}

/** The conversation, for the browser holding its secret; null for anyone else. */
export async function readCustomerChat(
  db: Db,
  caseId: string,
  secret: string,
  now: Date = new Date()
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
      ...emailCheckColumns,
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
  return {
    caseId: found.caseId,
    organizationId: found.organizationId,
    business: found.business,
    customerName: found.customerName,
    customerEmail: found.customerEmail,
    status: found.status,
    takeoverAt: found.takeoverAt,
    email: emailCheckOf(found, now),
    messages,
  }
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
  /** The customer proved their email with a code: only then are their orders read. */
  emailVerified: boolean
} | null> {
  const [found] = await db
    .select({
      organizationId: supportCase.organizationId,
      business: organization.name,
      customerName: supportCase.customerName,
      customerEmail: supportCase.customerEmail,
      status: supportCase.status,
      emailVerifiedAt: supportCase.emailVerifiedAt,
    })
    .from(supportCase)
    .innerJoin(organization, eq(organization.id, supportCase.organizationId))
    .where(eq(supportCase.id, caseId))
    .limit(1)
  if (!found) return null
  const { emailVerifiedAt, ...facts } = found
  return { ...facts, emailVerified: emailVerifiedAt !== null }
}

/** One earlier conversation of the same customer, as Eve is told of it (C-11). */
export type CustomerPastCase = {
  at: Date
  topic: string
  order: string | null
  status: CustomerChat["status"]
  /** Why Eve handed it to a person, when she did. */
  escalation: string | null
  /** The last few lines, oldest first, each cut to a sentence or two. */
  lines: { from: "customer" | "eve" | "specialist"; text: string }[]
}

/**
 * What the business already knows of this customer (C-11): their earlier conversations in the same workspace, newest
 * first, but only once this conversation's email is proved, and only conversations where that email was proved too.
 * Anyone can type an email, so an unproved conversation never reads, and is never read as, this customer's history.
 */
export async function customerHistory(
  db: Db,
  caseId: string,
  limit = 3
): Promise<CustomerPastCase[]> {
  const [current] = await db
    .select({
      organizationId: supportCase.organizationId,
      customerEmail: supportCase.customerEmail,
      emailVerifiedAt: supportCase.emailVerifiedAt,
    })
    .from(supportCase)
    .where(eq(supportCase.id, caseId))
    .limit(1)
  if (!current?.emailVerifiedAt) return []
  const earlier = await db
    .select({
      id: supportCase.id,
      at: supportCase.createdAt,
      topic: supportCase.topic,
      order: supportCase.orderNumber,
      status: supportCase.status,
      escalation: supportCase.escalation,
    })
    .from(supportCase)
    .where(
      and(
        eq(supportCase.organizationId, current.organizationId),
        eq(supportCase.customerEmail, current.customerEmail),
        isNotNull(supportCase.emailVerifiedAt),
        ne(supportCase.id, caseId)
      )
    )
    .orderBy(desc(supportCase.createdAt))
    .limit(Math.max(1, Math.min(limit, 10)))
  const past: CustomerPastCase[] = []
  for (const found of earlier) {
    const lines = await db
      .select({ from: supportMessage.from, text: supportMessage.text })
      .from(supportMessage)
      .where(eq(supportMessage.caseId, found.id))
      .orderBy(desc(supportMessage.createdAt))
      .limit(4)
    past.push({
      at: found.at,
      topic: found.topic,
      order: found.order,
      status: found.status,
      escalation: found.escalation,
      lines: lines
        .reverse()
        .map((line) => ({ from: line.from, text: line.text.slice(0, 280) })),
    })
  }
  return past
}

/** Eve needs the customer's email proved before she reads an order: from now on their page offers the code. */
export async function askCustomerEmailCheck(
  db: Db,
  caseId: string,
  now: Date = new Date()
): Promise<void> {
  await db
    .update(supportCase)
    .set({ emailCheckAskedAt: now })
    .where(
      and(eq(supportCase.id, caseId), isNull(supportCase.emailCheckAskedAt))
    )
}

export type CustomerEmailCode =
  | { status: "started"; code: string; email: string; expiresAt: Date }
  | { status: "verified" }
  | { status: "wait"; resendAt: Date }
  | { status: "limit" }

/**
 * A new code for the customer's email, which the caller sends: six digits, kept as their SHA-256, working ten minutes
 * and five wrong tries. A new code replaces the last one; "wait" before 45 seconds, "limit" after five in a conversation.
 */
export async function startCustomerEmailCheck(
  db: Db,
  chat: Pick<CustomerChat, "caseId" | "customerEmail">,
  now: Date = new Date()
): Promise<CustomerEmailCode> {
  const [row] = await db
    .select(emailCheckColumns)
    .from(supportCase)
    .where(eq(supportCase.id, chat.caseId))
    .limit(1)
  if (!row) return { status: "limit" }
  const check = emailCheckOf(row, now)
  if (check.state === "verified") return { status: "verified" }
  if (!check.resendAt) return { status: "limit" }
  if (check.resendAt > now) return { status: "wait", resendAt: check.resendAt }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const expiresAt = new Date(
    now.getTime() + CUSTOMER_EMAIL_CHECK.minutes * 60_000
  )
  // Only the row as read is updated: two requests at once send one code.
  const updated = await db
    .update(supportCase)
    .set({
      emailCheckAskedAt: row.emailCheckAskedAt ?? now,
      emailCodeHash: hash(code),
      emailCodeExpiresAt: expiresAt,
      emailCodeSentAt: now,
      emailCodeSends: row.emailCodeSends + 1,
      emailCodeTries: 0,
    })
    .where(
      and(
        eq(supportCase.id, chat.caseId),
        eq(supportCase.emailCodeSends, row.emailCodeSends),
        isNull(supportCase.emailVerifiedAt)
      )
    )
    .returning({ id: supportCase.id })
  if (updated.length === 0) return { status: "wait", resendAt: now }
  return { status: "started", code, email: chat.customerEmail, expiresAt }
}

export type CustomerEmailConfirmation =
  "verified" | "wrong" | "expired" | "locked" | "none"

/** The code the customer typed. "verified" proves the email for good; a wrong one counts against the five tries. */
export async function confirmCustomerEmail(
  db: Db,
  caseId: string,
  code: string,
  now: Date = new Date()
): Promise<CustomerEmailConfirmation> {
  const [row] = await db
    .select(emailCheckColumns)
    .from(supportCase)
    .where(eq(supportCase.id, caseId))
    .limit(1)
  if (!row) return "none"
  if (row.emailVerifiedAt) return "verified"
  if (!row.emailCodeHash || !row.emailCodeExpiresAt) return "none"
  if (row.emailCodeTries >= CUSTOMER_EMAIL_CHECK.tries) return "locked"
  if (row.emailCodeExpiresAt <= now) return "expired"
  const typed = String(code ?? "")
    .replace(/\D/g, "")
    .slice(0, 6)
  if (typed.length === 6 && hash(typed) === row.emailCodeHash) {
    await db
      .update(supportCase)
      .set({
        emailVerifiedAt: now,
        emailCodeHash: null,
        emailCodeExpiresAt: null,
      })
      .where(eq(supportCase.id, caseId))
    return "verified"
  }
  const [counted] = await db
    .update(supportCase)
    .set({ emailCodeTries: sql`${supportCase.emailCodeTries} + 1` })
    .where(eq(supportCase.id, caseId))
    .returning({ tries: supportCase.emailCodeTries })
  return (counted?.tries ?? CUSTOMER_EMAIL_CHECK.tries) >=
    CUSTOMER_EMAIL_CHECK.tries
    ? "locked"
    : "wrong"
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
