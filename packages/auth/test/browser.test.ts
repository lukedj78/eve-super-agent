import {
  answerBrowserPrompt,
  askInBrowserSession,
  createBrowserSession,
  createHandoff,
  getBrowserSession,
  getHandoff,
  moveHandoff,
  schema,
  sendBrowserMessage,
  setBrowserDevice,
  stopBrowserSession,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Company knowledge sources (F6): https addresses and Slack channel names only, a new source waits for its first sync,
// pause, resume and retry, and another workspace neither sees nor changes them, nor their citations.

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
})

describe("browser sessions", () => {
  it("lets the person write, stop, pick the device and answer", async () => {
    const id = await createBrowserSession(ctx.db, alpha, alice, {
      title: "Order 4471",
    })
    expect(await setBrowserDevice(ctx.db, alpha, alice, id, "desktop")).toBe(
      true
    )
    expect(await sendBrowserMessage(ctx.db, alpha, alice, id, "  ")).toBe(false)
    expect(
      await sendBrowserMessage(ctx.db, alpha, alice, id, "Check order 4471")
    ).toBe(true)
    expect(await setBrowserDevice(ctx.db, alpha, alice, id, "browser")).toBe(
      false
    )
    const session = await getBrowserSession(ctx.db, alpha, alice, id)
    expect(session).toMatchObject({
      device: "desktop",
      status: "working",
      turns: [{ role: "user", text: "Check order 4471" }],
    })
    expect(await stopBrowserSession(ctx.db, alpha, alice, id)).toBe(true)
    expect(await answerBrowserPrompt(ctx.db, alpha, alice, id, "Yes")).toBe(
      false
    )
    await askInBrowserSession(ctx.db, alpha, alice, id, {
      kind: "options",
      question: "Which delivery?",
      options: [{ value: "express", label: "Express" }],
    })
    expect(await answerBrowserPrompt(ctx.db, alpha, alice, id, "Express")).toBe(
      true
    )
    expect(
      await answerBrowserPrompt(ctx.db, alpha, alice, id, "Standard")
    ).toBe(false)
    expect((await getBrowserSession(ctx.db, alpha, alice, id))?.status).toBe(
      "working"
    )
  })

  it("hands the screen over through a link for its person, for a short time", async () => {
    const id = await createBrowserSession(ctx.db, alpha, alice, {
      title: "Sign in",
    })
    const now = new Date("2026-12-01T10:00:00Z")
    const link = await createHandoff(
      ctx.db,
      alpha,
      alice,
      id,
      { need: "Type the code", steps: ["Take over", "Hand back"] },
      now
    )
    expect(link).not.toBeNull()
    const token = link!.token
    expect(await getHandoff(ctx.db, beta, alice, token, now)).toBeNull()
    expect(await getHandoff(ctx.db, alpha, alice, token, now)).toMatchObject({
      need: "Type the code",
      stage: "waiting",
      expired: false,
    })
    expect(
      await moveHandoff(ctx.db, alpha, alice, token, "handed-back", now)
    ).toBe(false)
    expect(
      await moveHandoff(ctx.db, alpha, alice, token, "in-control", now)
    ).toBe(true)
    expect(
      await moveHandoff(ctx.db, alpha, alice, token, "handed-back", now)
    ).toBe(true)
    expect((await getBrowserSession(ctx.db, alpha, alice, id))?.status).toBe(
      "working"
    )
    const late = await createHandoff(
      ctx.db,
      alpha,
      alice,
      id,
      { need: "x" },
      now
    )
    const later = new Date(now.getTime() + 16 * 60_000)
    expect(
      (await getHandoff(ctx.db, alpha, alice, late!.token, later))?.expired
    ).toBe(true)
    expect(
      await moveHandoff(ctx.db, alpha, alice, late!.token, "in-control", later)
    ).toBe(false)
  })

  it("is not seen or changed from another workspace", async () => {
    const id = await createBrowserSession(ctx.db, alpha, alice, {
      title: "Private",
    })
    expect(await getBrowserSession(ctx.db, beta, alice, id)).toBeNull()
    expect(await sendBrowserMessage(ctx.db, beta, alice, id, "Hi")).toBe(false)
    expect(await stopBrowserSession(ctx.db, beta, alice, id)).toBe(false)
    expect(
      await createHandoff(ctx.db, beta, alice, id, { need: "x" })
    ).toBeNull()
  })
})
