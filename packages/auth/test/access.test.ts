import {
  getAccessPolicy,
  schema,
  setChannelAccess,
  setPersonAccess,
  setRoleAccess,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Who can use Eve (H8): careful defaults, one policy per workspace, and only members who are not owners listed by
// name. Two workspaces: Alpha (Alice, owner; Mia, member) and Beta (Bob, owner).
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
  alice = await idOf("alice@example.com")
  await signIn("mia@example.com", "Mia Lane")
  mia = await idOf("mia@example.com")
  await ctx.db.insert(schema.member).values({
    id: "mia-alpha",
    organizationId: alpha,
    userId: mia,
    role: "member",
    createdAt: new Date(),
  })
})

describe("access policy", () => {
  it("starts careful and changes per workspace", async () => {
    const policy = await getAccessPolicy(ctx.db, alpha)
    expect(policy.roles).toEqual({
      admin: "approve",
      member: "approve",
      guest: "none",
    })
    expect(new Set(Object.values(policy.channels))).toEqual(
      new Set(["members"])
    )
    expect(policy.people).toEqual({})
    expect(await setRoleAccess(ctx.db, alpha, alice, "member", "ask")).toBe(
      "approve"
    )
    expect(
      await setChannelAccess(ctx.db, alpha, alice, "slack", "everyone")
    ).toBe("members")
    const changed = await getAccessPolicy(ctx.db, alpha)
    expect(changed.roles.member).toBe("ask")
    expect(changed.channels.slack).toBe("everyone")
    const other = await getAccessPolicy(ctx.db, beta)
    expect(other.roles.member).toBe("approve")
    expect(other.channels.slack).toBe("members")
  })

  it("lists only members who are not owners, in their own workspace", async () => {
    expect(await setPersonAccess(ctx.db, alpha, alice, alice, "none")).toEqual({
      ok: false,
    })
    expect(await setPersonAccess(ctx.db, beta, alice, mia, "none")).toEqual({
      ok: false,
    })
    expect(await setPersonAccess(ctx.db, alpha, alice, mia, "none")).toEqual({
      ok: true,
      before: null,
    })
    expect((await getAccessPolicy(ctx.db, alpha)).people).toEqual({
      [mia]: "none",
    })
    expect((await getAccessPolicy(ctx.db, beta)).people).toEqual({})
    expect(await setPersonAccess(ctx.db, alpha, alice, mia, null)).toEqual({
      ok: true,
      before: "none",
    })
    expect((await getAccessPolicy(ctx.db, alpha)).people).toEqual({})
  })

  it("forgets a listed person who leaves the workspace", async () => {
    await setPersonAccess(ctx.db, alpha, alice, mia, "ask")
    await ctx.db.delete(schema.member).where(eq(schema.member.id, "mia-alpha"))
    expect((await getAccessPolicy(ctx.db, alpha)).people).toEqual({})
  })
})
