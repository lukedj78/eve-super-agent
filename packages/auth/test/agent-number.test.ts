import {
  claimAgentNumber,
  formatPhoneNumber,
  parseNumberPool,
  schema,
  setAgentNumberChannels,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Agent numbers (G6): one number per person and workspace, from the deployment's numbers, handed out in the order
// people asked; nobody gets a number someone else holds. Two workspaces: Alpha (Alice, owner) and Beta (Bob, owner),
// and Mia, a member of both.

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
let bob: string
let mia: string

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
  await signIn("mia@example.com", "Mia Ross")
  ;[alice, bob, mia] = (await Promise.all(
    ["alice", "bob", "mia"].map((name) => idOf(`${name}@example.com`))
  )) as [string, string, string]
})

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute))

describe("agent numbers", () => {
  it("reads only E.164 numbers from the setting, each once", () => {
    expect(
      parseNumberPool("+1 (202) 555-0188, +12025550188;+44 20 7946 0958, x,12")
    ).toEqual(["+12025550188", "+442079460958"])
    expect(parseNumberPool(undefined)).toEqual([])
    expect(formatPhoneNumber("+12025550188")).toBe("+1 (202) 555-0188")
    expect(formatPhoneNumber("+442079460958")).toBe("+442079460958")
  })

  it("hands numbers out in the order people asked, and keeps a waiting person's place", async () => {
    const pool = ["+12025550188"]
    // No numbers set up: nobody is queued and nothing is written.
    expect(await claimAgentNumber(ctx.db, [], alpha, alice, at(0))).toEqual({
      status: "waiting",
    })
    expect(await ctx.db.select().from(schema.agentNumber)).toEqual([])
    const first = await claimAgentNumber(ctx.db, pool, alpha, alice, at(1))
    expect(first).toEqual({
      status: "ready",
      record: {
        number: "+12025550188",
        texts: true,
        calls: false,
        verifiedPhone: null,
      },
    })
    expect(await claimAgentNumber(ctx.db, pool, beta, bob, at(2))).toEqual({
      status: "waiting",
    })
    // The same person in another workspace is someone else for the number: Mia waits behind Bob.
    expect(await claimAgentNumber(ctx.db, pool, alpha, mia, at(3))).toEqual({
      status: "waiting",
    })
    // A second number goes to Bob, who asked first, even though Mia loads the page first.
    const grown = [...pool, "+12025550189"]
    expect(await claimAgentNumber(ctx.db, grown, alpha, mia, at(4))).toEqual({
      status: "waiting",
    })
    expect(await claimAgentNumber(ctx.db, grown, beta, bob, at(5))).toEqual({
      status: "ready",
      record: {
        number: "+12025550189",
        texts: true,
        calls: false,
        verifiedPhone: null,
      },
    })
    // Loading again keeps the same number.
    expect(await claimAgentNumber(ctx.db, grown, alpha, alice, at(6))).toEqual(
      first
    )
  })

  it("keeps the channels per person and gives a number back when it leaves the setting", async () => {
    await setAgentNumberChannels(ctx.db, alpha, alice, {
      texts: false,
      calls: true,
    })
    const pool = ["+12025550188", "+12025550189"]
    expect(await claimAgentNumber(ctx.db, pool, alpha, alice)).toEqual({
      status: "ready",
      record: {
        number: "+12025550188",
        texts: false,
        calls: true,
        verifiedPhone: null,
      },
    })
    expect(await claimAgentNumber(ctx.db, pool, beta, bob)).toMatchObject({
      record: { texts: true, calls: false },
    })
    // Alice's number is taken out of the setting: she keeps the place she had when she first asked, ahead of Mia.
    const without = ["+12025550189", "+12025550190"]
    expect(await claimAgentNumber(ctx.db, without, alpha, mia)).toEqual({
      status: "waiting",
    })
    expect(await claimAgentNumber(ctx.db, without, alpha, alice)).toEqual({
      status: "ready",
      record: {
        number: "+12025550190",
        texts: false,
        calls: true,
        verifiedPhone: null,
      },
    })
    // Deleting a workspace frees its numbers for the next person waiting.
    await ctx.db
      .delete(schema.organization)
      .where(eq(schema.organization.id, beta))
    expect(await claimAgentNumber(ctx.db, without, alpha, mia)).toMatchObject({
      status: "ready",
      record: { number: "+12025550189" },
    })
  })
})
