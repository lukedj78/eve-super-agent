import {
  checkOrder,
  escalateSupportCase,
  findSupportCustomer,
  getSupportCase,
  getSupportSettings,
  listSupportCases,
  openSupportCase,
  putSupportOrder,
  replyToSupportCase,
  resolveSupportCase,
  saveSupportSettings,
  setSupportTakeover,
  SupportInputError,
  ticketTargetFor,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Customer support (K1, K2, K3): what Eve may do for an order follows the rules, a reply needs a takeover, only its
// holder gives a conversation back, ticket targets fit their system, and another workspace sees none of it.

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

let alpha: string
let beta: string
let alice: string
let bob: string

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
  alice = (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, "alice@example.com"))
  )[0]!.id
  bob = (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, "bob@example.com"))
  )[0]!.id
})

const rules = {
  refundDays: 30,
  refundLimitCents: 10000,
  cancelBeforeShipping: true,
  returns: true,
  addressAfterShipping: false,
  overLimit: "escalate" as const,
}
const now = new Date("2026-12-18T10:00:00Z")
const day = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000)
const verdicts = (checks: ReturnType<typeof checkOrder>) =>
  Object.fromEntries(checks.map((c) => [c.action, c.verdict]))

describe("what Eve may do for an order", () => {
  it("cancels and moves an order only while it is in the warehouse", () => {
    const processing = {
      status: "processing" as const,
      totalCents: 6200,
      shippedAt: null,
      deliveredAt: null,
    }
    expect(verdicts(checkOrder(rules, processing, now))).toEqual({
      cancel: "allowed",
      address: "allowed",
      return: "not-allowed",
      refund: "allowed",
    })
    expect(
      verdicts(
        checkOrder({ ...rules, cancelBeforeShipping: false }, processing, now)
      ).cancel
    ).toBe("approval")
    const shipped = {
      status: "shipped" as const,
      totalCents: 12900,
      shippedAt: day(3),
      deliveredAt: null,
    }
    expect(verdicts(checkOrder(rules, shipped, now))).toEqual({
      cancel: "not-allowed",
      address: "not-allowed",
      return: "allowed",
      refundAlone: "allowed",
      refundFull: "approval",
    })
    expect(
      verdicts(
        checkOrder({ ...rules, addressAfterShipping: true }, shipped, now)
      ).address
    ).toBe("allowed")
    const full = checkOrder({ ...rules, overLimit: "owner" }, shipped, now).at(
      -1
    )
    expect(full).toMatchObject({
      action: "refundFull",
      reason: "refundOwner",
      values: { amount: 12900 },
    })
  })

  it("opens a return only within the window after delivery", () => {
    const inWindow = {
      status: "delivered" as const,
      totalCents: 8400,
      shippedAt: day(25),
      deliveredAt: day(20),
    }
    expect(verdicts(checkOrder(rules, inWindow, now))).toMatchObject({
      return: "allowed",
      refund: "allowed",
    })
    const late = { ...inWindow, deliveredAt: day(45) }
    expect(verdicts(checkOrder(rules, late, now))).toMatchObject({
      return: "not-allowed",
      refund: "not-allowed",
    })
    expect(
      verdicts(checkOrder({ ...rules, returns: false }, inWindow, now)).return
    ).toBe("approval")
    const returned = { ...inWindow, status: "returned" as const }
    expect(
      new Set(checkOrder(rules, returned, now).map((c) => c.verdict))
    ).toEqual(new Set(["not-allowed"]))
  })
})

describe("support settings", () => {
  it("keeps the rules a workspace saves, checked, and starts from the defaults", async () => {
    expect(await getSupportSettings(ctx.db, alpha)).toMatchObject({
      refundDays: 30,
      refundLimitCents: 10000,
      ticketSystem: "built-in",
    })
    const draft = {
      refundDays: "14",
      refundLimit: "75,50",
      currency: "€",
      cancelBeforeShipping: true,
      returns: false,
      addressAfterShipping: true,
      overLimit: "owner",
      channels: {
        web: true,
        email: false,
        sms: true,
        updates: true,
        fax: true,
      },
      ticketSystem: "webhook",
      ticketTarget: "https://desk.example.com/hooks/eve",
    }
    const saved = await saveSupportSettings(ctx.db, alpha, draft)
    expect(saved).toMatchObject({
      refundDays: 14,
      refundLimitCents: 7550,
      returns: false,
      overLimit: "owner",
      channels: { web: true, email: false, sms: true, updates: true },
      ticketTarget: "https://desk.example.com/hooks/eve",
    })
    expect(saved.channels).not.toHaveProperty("fax")
    await expect(
      saveSupportSettings(ctx.db, alpha, { ...draft, refundDays: "400" })
    ).rejects.toBeInstanceOf(SupportInputError)
    await expect(
      saveSupportSettings(ctx.db, alpha, { ...draft, refundLimit: "lots" })
    ).rejects.toMatchObject({ field: "refundLimit" })
    await expect(
      saveSupportSettings(ctx.db, alpha, {
        ...draft,
        ticketTarget: "http://desk.example.com",
      })
    ).rejects.toMatchObject({ field: "ticketTarget" })
    expect((await getSupportSettings(ctx.db, beta)).refundDays).toBe(30)
  })

  it("accepts a ticket target only in the shape of its system", () => {
    expect(ticketTargetFor("built-in", "anything")).toBe("")
    expect(ticketTargetFor("email", "Help@Shop.example")).toBe(
      "help@shop.example"
    )
    expect(ticketTargetFor("email", "not an address")).toBeNull()
    expect(
      ticketTargetFor("webhook", "https://user:pw@desk.example.com")
    ).toBeNull()
    expect(ticketTargetFor("webhook", "ftp://desk.example.com")).toBeNull()
  })
})

describe("support conversations", () => {
  it("lets one person take over, reply word for word, give back and resolve", async () => {
    const id = await openSupportCase(ctx.db, alpha, {
      customerName: "Sofia Marino",
      customerEmail: "Sofia.Marino@example.com",
      topic: "Change the delivery address",
      channel: "web",
      orderNumber: "4471",
      messages: [{ from: "customer", text: "Can you send it elsewhere?" }],
    })
    expect(
      await escalateSupportCase(ctx.db, alpha, id, "Shipped already")
    ).toBe(true)
    expect((await listSupportCases(ctx.db, alpha))[0]).toMatchObject({
      id,
      status: "escalated",
    })
    expect(
      await replyToSupportCase(ctx.db, alpha, id, alice, "Alice", "Hi")
    ).toBe("notYours")
    expect(await setSupportTakeover(ctx.db, alpha, id, alice, true)).toBe("ok")
    expect(await setSupportTakeover(ctx.db, alpha, id, bob, true)).toBe("taken")
    expect(
      await replyToSupportCase(ctx.db, alpha, id, alice, "Alice", "  ")
    ).toBe("empty")
    expect(
      await replyToSupportCase(
        ctx.db,
        alpha,
        id,
        alice,
        "Alice",
        "I'll sort it out"
      )
    ).toBe("ok")
    const open = await getSupportCase(ctx.db, alpha, id)
    expect(open?.status).toBe("specialist")
    expect(open?.messages.at(-1)).toMatchObject({
      from: "specialist",
      author: "Alice",
      text: "I'll sort it out",
    })
    expect(await resolveSupportCase(ctx.db, alpha, id, bob)).toBe(false)
    expect(await resolveSupportCase(ctx.db, alpha, id, alice)).toBe(true)
    expect(await listSupportCases(ctx.db, alpha)).toHaveLength(0)
    expect((await listSupportCases(ctx.db, alpha, "resolved"))[0]?.id).toBe(id)
    expect(await setSupportTakeover(ctx.db, alpha, id, alice, true)).toBe(
      "resolved"
    )
    expect(await getSupportCase(ctx.db, beta, id)).toBeNull()
    expect(await setSupportTakeover(ctx.db, beta, id, bob, true)).toBe(
      "notFound"
    )
  })

  it("finds a customer by email or order number, in their workspace only", async () => {
    await putSupportOrder(ctx.db, alpha, {
      number: "4471",
      customerName: "Sofia Marino",
      customerEmail: "sofia.marino@example.com",
      items: "Linen bedding set",
      totalCents: 12900,
      status: "shipped",
      placedAt: day(4),
      shippedAt: day(3),
      deliveredAt: null,
    })
    await putSupportOrder(ctx.db, alpha, {
      number: "4188",
      customerName: "Sofia Marino",
      customerEmail: "sofia.marino@example.com",
      items: "Set of 4 glasses",
      totalCents: 3200,
      status: "returned",
      placedAt: day(80),
      shippedAt: day(79),
      deliveredAt: day(77),
    })
    const byNumber = await findSupportCustomer(ctx.db, alpha, "#4471")
    expect(byNumber).toMatchObject({
      email: "sofia.marino@example.com",
      spentCents: 12900,
      openCases: 0,
    })
    expect(byNumber?.orders.map((o) => o.number)).toEqual(["4471", "4188"])
    expect(
      (await findSupportCustomer(ctx.db, alpha, "SOFIA.MARINO@example.com"))
        ?.name
    ).toBe("Sofia Marino")
    expect(
      await findSupportCustomer(ctx.db, alpha, "nobody@example.com")
    ).toBeNull()
    expect(await findSupportCustomer(ctx.db, beta, "4471")).toBeNull()
  })
})
