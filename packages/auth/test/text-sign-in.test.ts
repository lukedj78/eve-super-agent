import {
  approveTextSignIn,
  claimAgentNumber,
  confirmPhoneByText,
  saveAgentContext,
  schema,
  startPhoneCheck,
  TEXT_SIGN_IN,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Signing in by text (A4): a browser shows a code, the person texts "SIGN IN <code>" to their agent number from the
// phone they proved, and only that browser, with its secret, turns it into a session, once. Alice has the number and a
// proved phone; Bob has a number and a phone he never proved.

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

const NUMBER = "+12025550188"
const BOB_NUMBER = "+12025550189"
const ALICE_PHONE = "+447700900123"
const BOB_PHONE = "+447700900456"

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

async function workspaceOf(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  return ((await response.json()) as { id: string }).id
}

const idOf = async (email: string) =>
  (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email))
  )[0]!.id

type Started = { id: string; secret: string; code: string; expiresAt: string }

async function start(): Promise<Started> {
  const response = await ctx.auth.handler(jsonPost("/text-sign-in/start", {}))
  expect(response.status).toBe(200)
  return (await response.json()) as Started
}

const status = async (pair: { id: string; secret: string }) =>
  (
    (await (
      await ctx.auth.handler(jsonPost("/text-sign-in/status", pair))
    ).json()) as { state: string }
  ).state

const finish = (pair: { id: string; secret: string }) =>
  ctx.auth.handler(jsonPost("/text-sign-in/finish", pair))

const empty = {
  agentName: "",
  yourName: "",
  about: "",
  email: "",
  address: "",
  birthday: "",
}

beforeAll(async () => {
  process.env.EVE_MESSAGING_NUMBERS = `${NUMBER},${BOB_NUMBER}`
  ctx = await setup()
  const alpha = await workspaceOf(
    await signIn("alice@example.com", "Alice Park"),
    "Alpha"
  )
  const beta = await workspaceOf(
    await signIn("bob@example.com", "Bob Stone"),
    "Beta"
  )
  const alice = await idOf("alice@example.com")
  const bob = await idOf("bob@example.com")
  await claimAgentNumber(ctx.db, [NUMBER], alpha, alice)
  await claimAgentNumber(ctx.db, [NUMBER, BOB_NUMBER], beta, bob)
  await saveAgentContext(ctx.db, alpha, alice, { ...empty, phone: ALICE_PHONE })
  await saveAgentContext(ctx.db, beta, bob, { ...empty, phone: BOB_PHONE })
  const check = await startPhoneCheck(ctx.db, alpha, alice)
  if (check.status !== "started") throw new Error("no phone check")
  expect(
    (await confirmPhoneByText(ctx.db, NUMBER, ALICE_PHONE, check.code))?.status
  ).toBe("verified")
})

describe("signing in by text", () => {
  it("gives no code on a server with no agent numbers to text", async () => {
    const numbers = process.env.EVE_MESSAGING_NUMBERS
    process.env.EVE_MESSAGING_NUMBERS = ""
    try {
      const response = await ctx.auth.handler(
        jsonPost("/text-sign-in/start", {})
      )
      expect(response.status).toBe(404)
    } finally {
      process.env.EVE_MESSAGING_NUMBERS = numbers
    }
  })

  it("signs in the browser that showed the code, once", async () => {
    const started = await start()
    expect(started.code).toMatch(/^\d{6}$/)
    expect(await status(started)).toBe("waiting")
    // Not yet texted: nothing to finish.
    expect((await finish(started)).status).toBe(400)

    expect(
      await approveTextSignIn(
        ctx.db,
        NUMBER,
        ALICE_PHONE,
        `Sign in ${started.code.slice(0, 3)} ${started.code.slice(3)}`
      )
    ).toEqual({
      status: "approved",
      userId: await idOf("alice@example.com"),
      timezone: null,
    })
    expect(await status(started)).toBe("approved")
    // Someone with the id but not the secret learns nothing and gets nothing.
    expect(await status({ id: started.id, secret: "guess" })).toBe("unknown")
    expect((await finish({ id: started.id, secret: "guess" })).status).toBe(400)

    const done = await finish(started)
    expect(done.status).toBe(200)
    const cookie = done.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ")
    const session = await ctx.auth.api.getSession({
      headers: new Headers({ cookie }),
    })
    expect(session?.user.email).toBe("alice@example.com")
    // Once: the same pair does not sign in again.
    expect((await finish(started)).status).toBe(400)
    expect(await status(started)).toBe("used")
  })

  it("counts only a sign-in text from a proved phone to its own number", async () => {
    const started = await start()
    const text = `SIGN IN ${started.code}`
    // An ordinary message goes on to Eve; the words are what make it a sign-in.
    expect(
      await approveTextSignIn(ctx.db, NUMBER, ALICE_PHONE, started.code)
    ).toBeNull()
    // Bob's phone was never proved; Alice's phone to Bob's number is not Bob.
    expect(
      await approveTextSignIn(ctx.db, BOB_NUMBER, BOB_PHONE, text)
    ).toBeNull()
    expect(
      await approveTextSignIn(ctx.db, BOB_NUMBER, ALICE_PHONE, text)
    ).toBeNull()
    expect(await status(started)).toBe("waiting")
  })

  it("stops counting a phone's sign-in texts after five codes that match nothing", async () => {
    const started = await start()
    const wrong = started.code === "000000" ? "111111" : "000000"
    for (let miss = 0; miss < TEXT_SIGN_IN.misses; miss++)
      expect(
        await approveTextSignIn(ctx.db, NUMBER, ALICE_PHONE, `SIGN IN ${wrong}`)
      ).toEqual({ status: "unknown" })
    // Even the right code is refused for the rest of the window.
    expect(
      await approveTextSignIn(
        ctx.db,
        NUMBER,
        ALICE_PHONE,
        `SIGN IN ${started.code}`
      )
    ).toEqual({ status: "blocked" })
    expect(await status(started)).toBe("waiting")
  })

  it("lets a code go after ten minutes", async () => {
    const started = await start()
    const later = new Date(Date.parse(started.expiresAt) + 1_000)
    expect(
      await approveTextSignIn(
        ctx.db,
        BOB_NUMBER,
        ALICE_PHONE,
        `SIGN IN ${started.code}`,
        later
      )
    ).toBeNull()
  })
})
