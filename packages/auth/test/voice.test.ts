import {
  addVoiceLine,
  endVoiceCall,
  listVoiceCalls,
  schema,
  startVoiceCall,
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

describe("voice calls", () => {
  it("keeps one open call per person, ended on the server within the cap", async () => {
    const start = new Date("2026-12-01T10:00:00Z")
    const first = await startVoiceCall(ctx.db, alpha, alice, start)
    const second = await startVoiceCall(
      ctx.db,
      alpha,
      alice,
      new Date("2026-12-01T10:01:00Z")
    )
    const [latest, earlier] = await listVoiceCalls(ctx.db, alpha, alice)
    expect(latest?.id).toBe(second)
    expect(earlier).toMatchObject({
      id: first,
      endReason: "dropped",
      seconds: 60,
    })
    expect(
      await addVoiceLine(ctx.db, alpha, alice, second, {
        speaker: "you",
        text: " Where is order 4471? ",
      })
    ).toBe(true)
    expect(
      await addVoiceLine(ctx.db, alpha, alice, first, {
        speaker: "eve",
        text: "Too late",
      })
    ).toBe(false)
    expect(
      await endVoiceCall(
        ctx.db,
        alpha,
        alice,
        second,
        "hung-up",
        new Date("2026-12-01T10:30:00Z")
      )
    ).toBe(600)
    expect((await listVoiceCalls(ctx.db, alpha, alice))[0]).toMatchObject({
      endReason: "cap",
      transcript: [{ speaker: "you", text: "Where is order 4471?" }],
    })
  })

  it("is the person's own, in its workspace only", async () => {
    const id = await startVoiceCall(ctx.db, alpha, alice)
    expect(await listVoiceCalls(ctx.db, beta, alice)).toEqual([])
    expect(await endVoiceCall(ctx.db, beta, alice, id, "hung-up")).toBeNull()
    expect(
      await addVoiceLine(ctx.db, beta, alice, id, {
        speaker: "you",
        text: "Hi",
      })
    ).toBe(false)
    expect(
      await endVoiceCall(ctx.db, alpha, alice, id, "hung-up")
    ).not.toBeNull()
    expect(await endVoiceCall(ctx.db, alpha, alice, id, "hung-up")).toBeNull()
  })
})
