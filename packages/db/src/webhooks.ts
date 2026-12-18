import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto"

import { and, desc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { webhookDelivery, webhookEndpoint } from "./schema/webhooks.ts"

// Webhook intake (H9): endpoints per workspace, each with its own token. Only the token's SHA-256 and its last four
// characters are kept: the whole token is returned once, when it is made. A call is recorded whatever happens; a call
// with the right token to an active endpoint keeps its body for the agent, which starts the work (a separate step).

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
  | { status: 202; result: "delivered" }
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
      : { status: 202, result: "delivered" }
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
