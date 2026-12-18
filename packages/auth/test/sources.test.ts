import {
  addSource,
  listRecentCitations,
  listSources,
  removeSource,
  retrySource,
  schema,
  SourceInputError,
  sourceAddress,
  sourceChannels,
  updateSource,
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

describe("knowledge sources", () => {
  it("keeps https addresses and Slack channel names only", () => {
    expect(sourceAddress("help.acme.example/hc#top", "helpdesk")).toBe(
      "https://help.acme.example/hc"
    )
    expect(sourceAddress("http://acme.example", "website")).toBeNull()
    expect(sourceAddress("https://user:pw@acme.example", "website")).toBeNull()
    expect(sourceAddress("https://acme.example", "notion")).toBeNull()
    expect(sourceAddress("https://www.notion.so/acme/Handbook", "notion")).toBe(
      "https://www.notion.so/acme/Handbook"
    )
    expect(sourceChannels("#Support, announcements #support")).toBe(
      "#support #announcements"
    )
    expect(sourceChannels("not a channel!")).toBeNull()
  })

  it("adds a source that waits for its first sync, for its workspace only", async () => {
    await expect(
      addSource(ctx.db, alpha, alice, {
        kind: "drive",
        name: "Handbook",
        location: "x",
        audience: "everyone",
      })
    ).rejects.toBeInstanceOf(SourceInputError)
    const source = await addSource(ctx.db, alpha, alice, {
      kind: "helpdesk",
      name: " Help  centre ",
      location: "help.acme.example",
      audience: "managers",
    })
    expect(source).toMatchObject({
      name: "Help centre",
      location: "https://help.acme.example/",
      audience: "managers",
      status: "pending",
    })
    expect(await listSources(ctx.db, beta)).toEqual([])
    expect(
      await updateSource(ctx.db, beta, source.id, { paused: true })
    ).toBeNull()
    expect(await retrySource(ctx.db, beta, source.id)).toBe(false)
    expect(await removeSource(ctx.db, beta, source.id)).toBeNull()
    await updateSource(ctx.db, alpha, source.id, { paused: true })
    expect((await listSources(ctx.db, alpha))[0]?.status).toBe("paused")
    await updateSource(ctx.db, alpha, source.id, { paused: false })
    expect((await listSources(ctx.db, alpha))[0]?.status).toBe("pending")
  })

  it("lists the last week's citations of the workspace's own sources", async () => {
    const [source] = await listSources(ctx.db, alpha)
    const now = new Date()
    await ctx.db.insert(schema.sourceCitation).values([
      {
        id: "c1",
        organizationId: alpha,
        sourceId: source!.id,
        quote: "Refunds within 30 days",
        place: "Refunds",
        askedBy: alice,
        askedAt: now,
      },
      {
        id: "c2",
        organizationId: alpha,
        sourceId: source!.id,
        quote: "Old",
        askedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      },
    ])
    expect(await listRecentCitations(ctx.db, alpha)).toMatchObject([
      {
        quote: "Refunds within 30 days",
        source: "Help centre",
        askedBy: "Alice Park",
      },
    ])
    expect(await listRecentCitations(ctx.db, beta)).toEqual([])
    expect(await removeSource(ctx.db, alpha, source!.id)).toEqual({
      name: "Help centre",
    })
    expect(await listRecentCitations(ctx.db, alpha)).toEqual([])
  })
})
