import {
  chatDevice,
  chatTotals,
  chosenChatDevice,
  createBrowserSession,
  getChat,
  getSharedChat,
  isChatShared,
  listChats,
  recordChat,
  schema,
  shareChat,
  stopSharingChat,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Conversations (B17) and shared copies (B14): a chat is recorded for its person only, totals add up in scope, a copy
// is shared only by its owner, opened only in its workspace, and a stopped copy shows nothing.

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

describe("conversations", () => {
  it("records a person's chat, keeps its first title and counts what they send", async () => {
    const now = new Date("2026-12-10T10:00:00Z")
    expect(
      await recordChat(
        ctx.db,
        alpha,
        alice,
        "s-1",
        { title: "Plan the launch" },
        now
      )
    ).toBe(true)
    expect(
      await recordChat(
        ctx.db,
        alpha,
        alice,
        "s-1",
        { title: "Something else", sent: true },
        now
      )
    ).toBe(true)
    expect(
      await recordChat(ctx.db, alpha, alice, "s-1", { sent: true }, now)
    ).toBe(true)
    // Someone else, or another workspace, cannot touch it.
    expect(
      await recordChat(ctx.db, beta, bob, "s-1", {
        title: "Mine now",
        sent: true,
      })
    ).toBe(false)
    const [chat] = await listChats(ctx.db, {
      organizationId: alpha,
      userId: alice,
    })
    expect(chat).toMatchObject({
      id: "s-1",
      title: "Plan the launch",
      messages: 2,
      channel: "web",
      person: "Alice Park",
    })
    expect(
      await listChats(ctx.db, { organizationId: alpha, userId: alice }, "slack")
    ).toHaveLength(0)
    expect(
      await listChats(ctx.db, { organizationId: beta, userId: null })
    ).toHaveLength(0)
    expect(
      await chatTotals(
        ctx.db,
        { organizationId: alpha, userId: null },
        new Date("2026-12-01T00:00:00Z")
      )
    ).toEqual({
      conversations: 1,
      messages: 2,
      tokens: 0,
      costMicros: 0,
    })
    expect((await getChat(ctx.db, alpha, "s-1"))?.owner).toBe("Alice Park")
    expect(await getChat(ctx.db, beta, "s-1")).toBeNull()
  })

  it("keeps the device a chat chose first, for its person only, and starts the browser with it (B1)", async () => {
    // Never chosen: nothing to show, and the browser reads auto.
    await recordChat(ctx.db, alpha, alice, "chat-device-none", { title: "x" })
    expect(
      await chosenChatDevice(ctx.db, alpha, alice, "chat-device-none")
    ).toBeNull()
    expect(await chatDevice(ctx.db, alpha, alice, "chat-device-none")).toBe(
      "auto"
    )
    // Chosen with the first message, then fixed: a later choice changes nothing.
    await recordChat(ctx.db, alpha, alice, "chat-device", {
      title: "Book a table",
      sent: true,
      device: "browser",
    })
    await recordChat(ctx.db, alpha, alice, "chat-device", {
      sent: true,
      device: "desktop",
    })
    expect(await chatDevice(ctx.db, alpha, alice, "chat-device")).toBe(
      "browser"
    )
    // A value that is not a device is ignored.
    await recordChat(ctx.db, alpha, alice, "chat-device-odd", {
      device: "phone" as never,
    })
    expect(
      await chosenChatDevice(ctx.db, alpha, alice, "chat-device-odd")
    ).toBeNull()
    // Someone else, or another workspace, reads auto and changes nothing.
    expect(await chatDevice(ctx.db, alpha, bob, "chat-device")).toBe("auto")
    expect(await chatDevice(ctx.db, beta, alice, "chat-device")).toBe("auto")
    expect(
      await recordChat(ctx.db, beta, bob, "chat-device", { device: "desktop" })
    ).toBe(false)
    expect(await chatDevice(ctx.db, alpha, alice, "chat-device")).toBe(
      "browser"
    )
    // The browser session started from the chat carries the choice.
    const id = await createBrowserSession(ctx.db, alpha, alice, {
      title: "Book a table",
      devicePreference: await chatDevice(ctx.db, alpha, alice, "chat-device"),
    })
    const [row] = await ctx.db
      .select({ devicePreference: schema.browserSession.devicePreference })
      .from(schema.browserSession)
      .where(eq(schema.browserSession.id, id))
    expect(row?.devicePreference).toBe("browser")
  })

  it("shares a frozen copy only by its owner, inside its workspace, until it is stopped", async () => {
    const turns = [
      {
        role: "user",
        text: "Plan the launch",
        files: [{ name: "brief.pdf", type: "application/pdf", size: 1200 }],
      },
      { role: "assistant", text: ["Here is a plan.", ""] },
      { role: "system", text: "ignored" },
    ]
    expect(await shareChat(ctx.db, alpha, bob, "s-1", "", turns)).toBeNull()
    expect(await shareChat(ctx.db, alpha, alice, "s-1", "", [])).toBeNull()
    const first = await shareChat(ctx.db, alpha, alice, "s-1", "", turns)
    expect(first).toMatch(/^[A-Za-z0-9_-]{32}$/)
    const copy = await getSharedChat(ctx.db, alpha, first!)
    expect(copy).toMatchObject({
      title: "Plan the launch",
      sharedBy: "Alice Park",
      stopped: false,
    })
    expect(copy?.turns).toEqual([
      {
        role: "user",
        text: "Plan the launch",
        files: [{ name: "brief.pdf", type: "application/pdf", size: 1200 }],
      },
      { role: "assistant", text: ["Here is a plan."] },
    ])
    expect(await getSharedChat(ctx.db, beta, first!)).toBeNull()
    expect(await isChatShared(ctx.db, alpha, alice, "s-1")).toBe(true)
    // Sharing again replaces the copy: the old link says it was stopped.
    const second = await shareChat(ctx.db, alpha, alice, "s-1", "Launch", turns)
    expect((await getSharedChat(ctx.db, alpha, first!))?.stopped).toBe(true)
    expect((await getSharedChat(ctx.db, alpha, second!))?.title).toBe("Launch")
    expect(await stopSharingChat(ctx.db, alpha, alice, "s-1")).toBe(1)
    expect(await getSharedChat(ctx.db, alpha, second!)).toMatchObject({
      stopped: true,
      turns: [],
    })
    expect(await isChatShared(ctx.db, alpha, alice, "s-1")).toBe(false)
    expect(await getSharedChat(ctx.db, alpha, "not a token")).toBeNull()
  })
})
