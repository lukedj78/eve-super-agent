import {
  claimDelivery,
  createWebhook,
  deleteWebhook,
  deliveryNote,
  listDeliveries,
  listWebhooks,
  pendingDeliveryIds,
  receiveWebhook,
  recordDeliveryWork,
  rotateWebhookToken,
  schema,
  setWebhookState,
  WebhookInputError,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Webhooks (H9): an endpoint belongs to one workspace; its token is kept only as a hash and its last four characters;
// a call is recorded whatever happens, but only a call with the right token to an active endpoint keeps its body.
// Two workspaces: Alpha (Alice, owner) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")
}

async function createWorkspace(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

const idOf = async (email: string) =>
  (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email))
  )[0]!.id

let alpha: string
let beta: string
let alice: string

beforeAll(async () => {
  ctx = await setup()
  alpha = await createWorkspace(
    await signIn("alice@example.com", "Alice Park"),
    "Alpha"
  )
  beta = await createWorkspace(
    await signIn("bob@example.com", "Bob Stone"),
    "Beta"
  )
  alice = await idOf("alice@example.com")
})

const body = (payload: unknown) => ({
  payload,
  size: JSON.stringify(payload).length,
})

describe("webhooks", () => {
  it("keeps only the token's hash and last four characters", async () => {
    const made = await createWebhook(ctx.db, alpha, alice, {
      name: " Deploys ",
      starts: "Check the deploy",
    })
    expect(made.token).toMatch(/^whk_/)
    expect(made.name).toBe("Deploys")
    const rows = await ctx.db.select().from(schema.webhookEndpoint)
    expect(JSON.stringify(rows)).not.toContain(made.token)
    const [hook] = await listWebhooks(ctx.db, alpha)
    expect(hook).toMatchObject({
      id: made.id,
      tokenEnd: made.token.slice(-4),
      state: "active",
      lastDeliveryAt: null,
    })
    expect(await listWebhooks(ctx.db, beta)).toEqual([])
    await expect(
      createWebhook(ctx.db, alpha, alice, { name: " ", starts: "x" })
    ).rejects.toBeInstanceOf(WebhookInputError)
  })

  it("records every call and keeps the body only when it is accepted", async () => {
    const made = await createWebhook(ctx.db, alpha, alice, {
      name: "Monitor",
      starts: "Open an incident",
    })
    const now = new Date("2026-12-18T10:00:00Z")
    expect(
      await receiveWebhook(ctx.db, "nope", made.token, body({}), now)
    ).toEqual({ status: 404 })
    expect(
      (await receiveWebhook(ctx.db, made.id, "whk_wrong", body({}), now)).status
    ).toBe(401)
    expect(
      (
        await receiveWebhook(
          ctx.db,
          made.id,
          made.token,
          body({ title: "Site down", extra: 1 }),
          now
        )
      ).status
    ).toBe(202)
    await setWebhookState(ctx.db, alpha, made.id, "paused")
    expect(
      (await receiveWebhook(ctx.db, made.id, made.token, body({ a: 1 }), now))
        .status
    ).toBe(200)
    const rows = await ctx.db
      .select()
      .from(schema.webhookDelivery)
      .where(eq(schema.webhookDelivery.endpointId, made.id))
    expect(
      rows.map((row) => [row.result, row.note, row.payload]).sort()
    ).toEqual([
      ["delivered", "Site down", { title: "Site down", extra: 1 }],
      ["ignored", "", null],
      ["rejected", "", null],
    ])
    const deliveries = await listDeliveries(ctx.db, alpha)
    expect(deliveries.every((d) => d.endpoint === "Monitor")).toBe(true)
    expect(await listDeliveries(ctx.db, beta)).toEqual([])
  })

  it("marks an endpoint failing after three refused calls in a row", async () => {
    const made = await createWebhook(ctx.db, alpha, alice, {
      name: "Billing",
      starts: "Open a task",
    })
    for (const minute of [1, 2, 3])
      await receiveWebhook(
        ctx.db,
        made.id,
        "whk_wrong",
        body({}),
        new Date(Date.UTC(2026, 11, 18, 11, minute))
      )
    const state = async () =>
      (await listWebhooks(ctx.db, alpha)).find((h) => h.id === made.id)!.state
    expect(await state()).toBe("failing")
    await receiveWebhook(
      ctx.db,
      made.id,
      made.token,
      body({}),
      new Date(Date.UTC(2026, 11, 18, 11, 4))
    )
    expect(await state()).toBe("active")
  })

  it("rotates, pauses and deletes only in its own workspace", async () => {
    const made = await createWebhook(ctx.db, alpha, alice, {
      name: "Forms",
      starts: "Draft a reply",
    })
    expect(await rotateWebhookToken(ctx.db, beta, made.id)).toBeNull()
    expect(await setWebhookState(ctx.db, beta, made.id, "paused")).toBeNull()
    expect(await deleteWebhook(ctx.db, beta, made.id)).toBeNull()
    const rotated = await rotateWebhookToken(ctx.db, alpha, made.id)
    expect(rotated?.token).not.toBe(made.token)
    expect(
      (await receiveWebhook(ctx.db, made.id, made.token, body({}))).status
    ).toBe(401)
    expect(
      (await receiveWebhook(ctx.db, made.id, rotated!.token, body({}))).status
    ).toBe(202)
    expect(await deleteWebhook(ctx.db, alpha, made.id)).toBe("Forms")
    expect(
      await ctx.db
        .select()
        .from(schema.webhookDelivery)
        .where(eq(schema.webhookDelivery.endpointId, made.id))
    ).toEqual([])
  })

  it("hands a received call to the agent once, with its instruction, and keeps what came of it", async () => {
    const made = await createWebhook(ctx.db, alpha, alice, {
      name: "Alerts",
      starts: "Investigate the alert",
    })
    const at = new Date("2026-12-18T12:00:00Z")
    const later = new Date("2026-12-18T12:02:00Z")
    const received = await receiveWebhook(
      ctx.db,
      made.id,
      made.token,
      body({ title: "Disk full" }),
      at
    )
    expect(received).toMatchObject({ status: 202, result: "delivered" })
    const id = "deliveryId" in received ? received.deliveryId : ""
    const refused = await receiveWebhook(
      ctx.db,
      made.id,
      "whk_no",
      body({}),
      at
    )
    expect(refused.status).toBe(401)
    const pending = await pendingDeliveryIds(ctx.db, { now: later })
    expect(pending).toContain(id)
    expect(
      await pendingDeliveryIds(ctx.db, { now: new Date(at.getTime() + 1000) })
    ).not.toContain(id)
    const claimed = await claimDelivery(ctx.db, id, later)
    expect(claimed).toMatchObject({
      organizationId: alpha,
      endpoint: "Alerts",
      starts: "Investigate the alert",
      payload: { title: "Disk full" },
    })
    expect(await claimDelivery(ctx.db, id, later)).toBeNull()
    expect(await pendingDeliveryIds(ctx.db, { now: later })).not.toContain(id)
    await recordDeliveryWork(ctx.db, id, { sessionId: "s1" })
    await recordDeliveryWork(ctx.db, id, { reply: "Cleaned the logs." })
    const [row] = await ctx.db
      .select()
      .from(schema.webhookDelivery)
      .where(eq(schema.webhookDelivery.id, id))
    expect([row!.sessionId, row!.reply, !!row!.finishedAt]).toEqual([
      "s1",
      "Cleaned the logs.",
      true,
    ])
    // Too old, paused, or not received: nothing to take up.
    const old = await receiveWebhook(ctx.db, made.id, made.token, body({}), at)
    const oldId = "deliveryId" in old ? old.deliveryId : ""
    expect(
      await claimDelivery(ctx.db, oldId, new Date("2026-12-20T12:00:00Z"))
    ).toBeNull()
    const fresh = await receiveWebhook(
      ctx.db,
      made.id,
      made.token,
      body({}),
      at
    )
    await setWebhookState(ctx.db, alpha, made.id, "paused")
    const freshId = "deliveryId" in fresh ? fresh.deliveryId : ""
    expect(await claimDelivery(ctx.db, freshId, later)).toBeNull()
  })

  it("takes the log line from the body's own summary", () => {
    expect(deliveryNote({ event: "deploy.succeeded" })).toBe("deploy.succeeded")
    expect(deliveryNote({ summary: " ", title: "Down" })).toBe("Down")
    expect(deliveryNote(["x"])).toBe("")
    expect(deliveryNote("text")).toBe("")
  })
})
