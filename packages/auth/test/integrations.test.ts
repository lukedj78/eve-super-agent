import {
  listIntegrations,
  readIntegrationTokens,
  removeIntegration,
  saveIntegration,
  schedulesUsing,
  schema,
  setIntegrationStatus,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Integrations (G2): a connection is the person's own in one workspace; its tokens are sealed for the workspace, the
// person and the service, never listed; removing it pauses the schedules that used it. Two workspaces: Alpha (Alice, owner; Mia, member, also in Beta) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return cookieOf(response)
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
let aliceId: string
let miaId: string

beforeAll(async () => {
  ctx = await setup()
  const aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  await signIn("mia@example.com", "Mia Ross")
  alpha = await createWorkspace(aliceCookie, "Alpha")
  beta = await createWorkspace(bobCookie, "Beta")
  aliceId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: aliceCookie })
  ))!.userId
  const [mia] = await ctx.db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, "mia@example.com"))
  miaId = mia!.id
  for (const organizationId of [alpha, beta])
    await ctx.db.insert(schema.member).values({
      id: `mia-${organizationId}`,
      organizationId,
      userId: miaId,
      role: "member",
      createdAt: new Date(),
    })
})

const SECRET = "a-test-server-secret-of-at-least-32-characters"

describe("integrations", () => {
  it("keeps a connection private to its person and workspace, with sealed tokens", async () => {
    await saveIntegration(ctx.db, SECRET, alpha, aliceId, "gmail", {
      account: "alice@example.com",
      tokens: { access: "ya29.secret-access", refresh: "1//secret-refresh" },
    })
    const [row] = await ctx.db.select().from(schema.integration)
    expect(JSON.stringify(row)).not.toContain("secret-access")
    const listed = await listIntegrations(ctx.db, alpha, aliceId)
    expect(listed.map((c) => [c.service, c.account, c.status])).toEqual([
      ["gmail", "alice@example.com", "connected"],
    ])
    expect(JSON.stringify(listed)).not.toContain("secret")
    expect(
      (await readIntegrationTokens(ctx.db, SECRET, alpha, aliceId, "gmail"))
        ?.access
    ).toBe("ya29.secret-access")
    // Another person in the same workspace, and the same person elsewhere, see nothing.
    expect(await listIntegrations(ctx.db, alpha, miaId)).toEqual([])
    expect(await listIntegrations(ctx.db, beta, aliceId)).toEqual([])
    expect(
      await readIntegrationTokens(ctx.db, SECRET, alpha, miaId, "gmail")
    ).toBeNull()
    // Tokens moved to another person's row do not open there.
    await ctx.db.insert(schema.integration).values({
      organizationId: alpha,
      userId: miaId,
      service: "gmail",
      sealed: row!.sealed,
    })
    await expect(
      readIntegrationTokens(ctx.db, SECRET, alpha, miaId, "gmail")
    ).rejects.toThrow()
    await setIntegrationStatus(ctx.db, alpha, aliceId, "gmail", "attention")
    expect((await listIntegrations(ctx.db, alpha, aliceId))[0]?.status).toBe(
      "attention"
    )
    // Reconnecting puts it back to connected.
    await saveIntegration(ctx.db, SECRET, alpha, aliceId, "gmail", {
      account: "alice@example.com",
      tokens: { access: "ya29.new" },
    })
    expect((await listIntegrations(ctx.db, alpha, aliceId))[0]?.status).toBe(
      "connected"
    )
  })

  it("pauses the schedules that post to a channel when Slack goes", async () => {
    await saveIntegration(ctx.db, SECRET, alpha, aliceId, "slack", {
      account: "Alpha",
      tokens: { access: "xoxp-secret" },
    })
    const base = {
      organizationId: alpha,
      userId: aliceId,
      repeat: "daily" as const,
      time: "08:00",
      timeZone: "UTC",
    }
    await ctx.db.insert(schema.schedule).values([
      {
        ...base,
        id: "s1",
        task: "Post the standup",
        deliver: "channel" as const,
      },
      {
        ...base,
        id: "s2",
        task: "Mail me a digest",
        deliver: "email" as const,
      },
      {
        ...base,
        id: "s3",
        userId: miaId,
        task: "Mia's post",
        deliver: "channel" as const,
      },
    ])
    expect(await schedulesUsing(ctx.db, alpha, aliceId, "slack")).toBe(1)
    expect(await schedulesUsing(ctx.db, alpha, aliceId, "gmail")).toBe(0)
    const removed = await removeIntegration(
      ctx.db,
      SECRET,
      alpha,
      aliceId,
      "slack"
    )
    expect(removed?.paused).toBe(1)
    expect(removed?.tokens?.access).toBe("xoxp-secret")
    const active = await ctx.db
      .select({ task: schema.schedule.task, active: schema.schedule.active })
      .from(schema.schedule)
    expect(active.sort((a, b) => a.task.localeCompare(b.task))).toEqual([
      { task: "Mail me a digest", active: true },
      { task: "Mia's post", active: true },
      { task: "Post the standup", active: false },
    ])
    expect(
      await removeIntegration(ctx.db, SECRET, alpha, aliceId, "slack")
    ).toBeNull()
  })
})
