import {
  isInstalledChannelKind,
  listWorkspaceChannels,
  readWorkspaceChannelSecret,
  removeWorkspaceChannel,
  saveWorkspaceChannel,
  schema,
  setWorkspaceChannelStatus,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Workspace channels (H7): Eve's app installed in Slack, Discord, GitHub or Linear for one workspace; what it acts
// with is sealed for the workspace and the kind, never listed, and opened only for its own workspace.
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

const SECRET = "a-test-server-secret-of-at-least-32-characters"

describe("workspace channels", () => {
  it("seals what a channel acts with and lists only where it is", async () => {
    expect(
      await saveWorkspaceChannel(ctx.db, SECRET, alpha, alice, "slack", {
        account: "Alpha HQ",
        secret: { access: "xoxb-very-secret" },
      })
    ).toBe(false)
    const rows = await ctx.db.select().from(schema.workspaceChannel)
    expect(JSON.stringify(rows)).not.toContain("xoxb-very-secret")
    const listed = await listWorkspaceChannels(ctx.db, alpha)
    expect(listed).toMatchObject([
      {
        kind: "slack",
        account: "Alpha HQ",
        status: "connected",
        installedByName: "Alice Park",
      },
    ])
    expect(JSON.stringify(listed)).not.toContain("xoxb")
    expect(await listWorkspaceChannels(ctx.db, beta)).toEqual([])
    expect(
      await readWorkspaceChannelSecret(ctx.db, SECRET, alpha, "slack")
    ).toEqual({ access: "xoxb-very-secret" })
    expect(
      await readWorkspaceChannelSecret(ctx.db, SECRET, beta, "slack")
    ).toBeNull()
  })

  it("cannot be opened as another workspace's channel", async () => {
    const [row] = await ctx.db
      .select()
      .from(schema.workspaceChannel)
      .where(eq(schema.workspaceChannel.organizationId, alpha))
    await ctx.db.insert(schema.workspaceChannel).values({
      ...row!,
      organizationId: beta,
    })
    await expect(
      readWorkspaceChannelSecret(ctx.db, SECRET, beta, "slack")
    ).rejects.toThrow()
    await ctx.db
      .delete(schema.workspaceChannel)
      .where(eq(schema.workspaceChannel.organizationId, beta))
  })

  it("installs again, records checks and removes", async () => {
    expect(
      await saveWorkspaceChannel(ctx.db, SECRET, alpha, alice, "slack", {
        account: "Alpha HQ",
        secret: { access: "xoxb-new" },
      })
    ).toBe(true)
    await setWorkspaceChannelStatus(ctx.db, alpha, "slack", "expired")
    expect((await listWorkspaceChannels(ctx.db, alpha))[0]?.status).toBe(
      "expired"
    )
    expect(
      await removeWorkspaceChannel(ctx.db, SECRET, beta, "slack")
    ).toBeNull()
    expect(
      await removeWorkspaceChannel(ctx.db, SECRET, alpha, "slack")
    ).toEqual({ access: "xoxb-new" })
    expect(await listWorkspaceChannels(ctx.db, alpha)).toEqual([])
    expect(isInstalledChannelKind("email")).toBe(false)
    expect(isInstalledChannelKind("github")).toBe(true)
  })
})
