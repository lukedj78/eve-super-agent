import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto"

import { and, asc, desc, eq, gt, isNull, lt } from "drizzle-orm"

import type { Db } from "./client.ts"
import { webhookDelivery, webhookEndpoint } from "./schema/webhooks.ts"

// Webhook intake (H9): endpoints per workspace, each with its own token. Only the token's SHA-256 and its last four
// characters are kept: the whole token is returned once, when it is made. A call is recorded whatever happens; a call
// with the right token to an active endpoint keeps its body for the agent, which takes each one up once (`claimDelivery`)
// and records its session and the reply it ended on.

export const WEBHOOK_NAME_MAX = 80
export const WEBHOOK_STARTS_MAX = 500
/** The largest body kept, in bytes. */
export const WEBHOOK_BODY_MAX = 64 * 1024

export class WebhookInputError extends Error {
  readonly field: "name" | "starts"
  constructor(field: "name" | "starts") {
    super(`Webhook: invalid ${field}`)
    this.field = field
  }
}

const hashOf = (token: string) =>
  createHash("sha256").update(token).digest("hex")
const newToken = () => `whk_${randomBytes(24).toString("base64url")}`

export type WebhookRecord = {
  id: string
  name: string
  starts: string
  tokenEnd: string
  state: "active" | "paused" | "failing"
  createdAt: Date
  lastDeliveryAt: Date | null
}

export type DeliveryRecord = {
  id: string
  endpointId: string
  endpoint: string
  result: "delivered" | "rejected" | "ignored"
  note: string
  receivedAt: Date
}

/** The workspace's endpoints, newest first; one whose last three calls were all refused is failing. */
export async function listWebhooks(
  db: Db,
  organizationId: string
): Promise<WebhookRecord[]> {
  const [rows, recent] = await Promise.all([
    db
      .select()
      .from(webhookEndpoint)
      .where(eq(webhookEndpoint.organizationId, organizationId))
      .orderBy(desc(webhookEndpoint.createdAt)),
    db
      .select({
        endpointId: webhookDelivery.endpointId,
        result: webhookDelivery.result,
      })
      .from(webhookDelivery)
      .where(eq(webhookDelivery.organizationId, organizationId))
      .orderBy(desc(webhookDelivery.receivedAt))
      .limit(500),
  ])
  return rows.map((row) => {
    const last = recent.filter((item) => item.endpointId === row.id).slice(0, 3)
    const failing =
      row.state === "active" &&
      last.length === 3 &&
      last.every((item) => item.result === "rejected")
    return {
      id: row.id,
      name: row.name,
      starts: row.starts,
      tokenEnd: row.tokenEnd,
      state: failing ? "failing" : row.state,
      createdAt: row.createdAt,
      lastDeliveryAt: row.lastDeliveryAt,
    }
  })
}

/** The workspace's latest calls, newest first. */
export async function listDeliveries(
  db: Db,
  organizationId: string,
  limit = 20
): Promise<DeliveryRecord[]> {
  return db
    .select({
      id: webhookDelivery.id,
      endpointId: webhookDelivery.endpointId,
      endpoint: webhookEndpoint.name,
      result: webhookDelivery.result,
      note: webhookDelivery.note,
      receivedAt: webhookDelivery.receivedAt,
    })
    .from(webhookDelivery)
    .innerJoin(
      webhookEndpoint,
      eq(webhookEndpoint.id, webhookDelivery.endpointId)
    )
    .where(eq(webhookDelivery.organizationId, organizationId))
    .orderBy(desc(webhookDelivery.receivedAt))
    .limit(limit)
}

function clean(name: string, starts: string) {
  const n = String(name ?? "").trim()
  const s = String(starts ?? "").trim()
  if (!n || n.length > WEBHOOK_NAME_MAX) throw new WebhookInputError("name")
  if (!s || s.length > WEBHOOK_STARTS_MAX) throw new WebhookInputError("starts")
  return { name: n, starts: s }
}

/** A new endpoint; returns it with its token, whole, this once. */
export async function createWebhook(
  db: Db,
  organizationId: string,
  userId: string,
  input: { name: string; starts: string }
): Promise<{ id: string; name: string; token: string }> {
  const values = clean(input.name, input.starts)
  const token = newToken()
  // Short, because it is the address's last part; 72 random bits.
  const id = randomBytes(9).toString("base64url")
  await db.insert(webhookEndpoint).values({
    id,
    organizationId,
    createdBy: userId,
    ...values,
    tokenHash: hashOf(token),
    tokenEnd: token.slice(-4),
  })
  return { id, name: values.name, token }
}

/** A new token for an endpoint of the workspace: the old one stops working at once. Null when there is no such one. */
export async function rotateWebhookToken(
  db: Db,
  organizationId: string,
  id: string
): Promise<{ name: string; token: string } | null> {
  const token = newToken()
  const [row] = await db
    .update(webhookEndpoint)
    .set({ tokenHash: hashOf(token), tokenEnd: token.slice(-4) })
    .where(
      and(
        eq(webhookEndpoint.organizationId, organizationId),
        eq(webhookEndpoint.id, id)
      )
    )
    .returning({ name: webhookEndpoint.name })
  return row ? { name: row.name, token } : null
}

export async function setWebhookState(
  db: Db,
  organizationId: string,
  id: string,
  state: "active" | "paused"
): Promise<string | null> {
  const [row] = await db
    .update(webhookEndpoint)
    .set({ state })
    .where(
      and(
        eq(webhookEndpoint.organizationId, organizationId),
        eq(webhookEndpoint.id, id)
      )
    )
    .returning({ name: webhookEndpoint.name })
  return row?.name ?? null
}

/** Deletes an endpoint and its calls; returns its name, or null when there is no such one in the workspace. */
export async function deleteWebhook(
  db: Db,
  organizationId: string,
  id: string
): Promise<string | null> {
  const [row] = await db
    .delete(webhookEndpoint)
    .where(
      and(
        eq(webhookEndpoint.organizationId, organizationId),
        eq(webhookEndpoint.id, id)
      )
    )
    .returning({ name: webhookEndpoint.name })
  return row?.name ?? null
}

const sameToken = (hash: string, token: string) => {
  const a = Buffer.from(hash, "hex")
  const b = Buffer.from(hashOf(token), "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}

/** A short line for the log: the body's own summary when it has one (summary, title, message, text, event, type). */
export function deliveryNote(payload: unknown): string {
  if (payload && typeof payload === "object" && !Array.isArray(payload))
    for (const key of [
      "summary",
      "title",
      "message",
      "text",
      "event",
      "type",
    ]) {
      const value = (payload as Record<string, unknown>)[key]
      if (typeof value === "string" && value.trim())
        return value.trim().slice(0, 140)
    }
  return ""
}

export type IntakeResult =
  | { status: 202; result: "delivered"; deliveryId: string }
  | { status: 200; result: "ignored" }
  | { status: 401; result: "rejected" }
  | { status: 404 }

/**
 * A call to an endpoint. Unknown endpoint: nothing is recorded. Wrong or missing token: refused, recorded without the
 * body. Paused: recorded as ignored. Otherwise the body is kept for the agent.
 */
export async function receiveWebhook(
  db: Db,
  id: string,
  token: string,
  body: { payload: unknown; size: number },
  now: Date = new Date()
): Promise<IntakeResult> {
  const [endpoint] = await db
    .select()
    .from(webhookEndpoint)
    .where(eq(webhookEndpoint.id, id))
    .limit(1)
  if (!endpoint) return { status: 404 }
  const base = {
    id: randomUUID(),
    organizationId: endpoint.organizationId,
    endpointId: endpoint.id,
    receivedAt: now,
    size: Math.max(0, Math.round(body.size)),
  }
  try {
    if (!token || !sameToken(endpoint.tokenHash, token)) {
      await db.insert(webhookDelivery).values({ ...base, result: "rejected" })
      return { status: 401, result: "rejected" }
    }
    const paused = endpoint.state === "paused"
    await db.insert(webhookDelivery).values({
      ...base,
      result: paused ? "ignored" : "delivered",
      note: deliveryNote(body.payload),
      payload: paused ? null : (body.payload ?? null),
    })
    await db
      .update(webhookEndpoint)
      .set({ lastDeliveryAt: now })
      .where(eq(webhookEndpoint.id, endpoint.id))
    return paused
      ? { status: 200, result: "ignored" }
      : { status: 202, result: "delivered", deliveryId: base.id }
  } catch (error) {
    // Deleted between the read and the write: the endpoint no longer exists.
    if (isForeignKeyViolation(error)) return { status: 404 }
    throw error
  }
}

function isForeignKeyViolation(error: unknown): boolean {
  for (
    let e: unknown = error;
    e && typeof e === "object";
    e = (e as { cause?: unknown }).cause
  )
    if ((e as { code?: unknown }).code === "23503") return true
  return false
}

/** A received call the agent takes up: what its endpoint starts, and the body it sent. */
export type ClaimedDelivery = {
  id: string
  organizationId: string
  endpointId: string
  endpoint: string
  starts: string
  payload: unknown
  receivedAt: Date
}

/** How long a received call waits for the agent before it is left alone: a day. */
export const DELIVERY_PICKUP_MS = 24 * 60 * 60 * 1000

/**
 * Takes up a received call, once: marks it started and returns it with its endpoint's instruction. Null when it was
 * already taken up, was not received (refused or ignored), is older than a day, or its endpoint is now paused.
 */
export async function claimDelivery(
  db: Db,
  id: string,
  now: Date = new Date()
): Promise<ClaimedDelivery | null> {
  const [found] = await db
    .select({ delivery: webhookDelivery, endpoint: webhookEndpoint })
    .from(webhookDelivery)
    .innerJoin(
      webhookEndpoint,
      eq(webhookEndpoint.id, webhookDelivery.endpointId)
    )
    .where(eq(webhookDelivery.id, String(id)))
    .limit(1)
  if (
    !found ||
    found.delivery.result !== "delivered" ||
    found.delivery.startedAt ||
    found.endpoint.state !== "active" ||
    now.getTime() - found.delivery.receivedAt.getTime() > DELIVERY_PICKUP_MS
  )
    return null
  // The update is the claim: of two callers racing for the same call, only one finds it still unstarted.
  const [claimed] = await db
    .update(webhookDelivery)
    .set({ startedAt: now })
    .where(
      and(
        eq(webhookDelivery.id, found.delivery.id),
        isNull(webhookDelivery.startedAt)
      )
    )
    .returning({ id: webhookDelivery.id })
  if (!claimed) return null
  return {
    id: found.delivery.id,
    organizationId: found.delivery.organizationId,
    endpointId: found.endpoint.id,
    endpoint: found.endpoint.name,
    starts: found.endpoint.starts,
    payload: found.delivery.payload,
    receivedAt: found.delivery.receivedAt,
  }
}

/** Received calls no one has taken up yet, oldest first, received at least `settleMs` ago and within the last day. */
export async function pendingDeliveryIds(
  db: Db,
  { now = new Date(), settleMs = 60_000, limit = 20 } = {}
): Promise<string[]> {
  const rows = await db
    .select({ id: webhookDelivery.id })
    .from(webhookDelivery)
    .where(
      and(
        eq(webhookDelivery.result, "delivered"),
        isNull(webhookDelivery.startedAt),
        gt(
          webhookDelivery.receivedAt,
          new Date(now.getTime() - DELIVERY_PICKUP_MS)
        ),
        lt(webhookDelivery.receivedAt, new Date(now.getTime() - settleMs))
      )
    )
    .orderBy(asc(webhookDelivery.receivedAt))
    .limit(limit)
  return rows.map((row) => row.id)
}

/** The session the agent started for a call, and later the reply it ended on (cut to 4,000 characters). */
export async function recordDeliveryWork(
  db: Db,
  id: string,
  work: { sessionId?: string; reply?: string; now?: Date }
): Promise<void> {
  const set: Partial<typeof webhookDelivery.$inferInsert> = {}
  if (work.sessionId) set.sessionId = work.sessionId
  if (work.reply !== undefined) {
    set.reply = work.reply.slice(0, 4000)
    set.finishedAt = work.now ?? new Date()
  }
  if (Object.keys(set).length === 0) return
  await db
    .update(webhookDelivery)
    .set(set)
    .where(eq(webhookDelivery.id, String(id)))
}
