import { schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// T-14: the workspace endpoints of Better Auth's organization plugin, called by a signed-in person of one workspace
// against another one, with ids they could have guessed or seen in a link. Every call must be refused and leave the
// other workspace as it was. Two workspaces: Alpha (Alice, owner; Mia, member) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx
let alice: string
let bob: string
let mia: string
let alpha: string
let beta: string
let betaInvite: string
let bobMemberId: string

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")

async function signIn(email: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", {
      email,
      otp: ctx.codeSentTo(email),
      name: "Person",
    })
  )
  expect(response.status).toBe(200)
  return cookieOf(response)
}

const post = (path: string, body: unknown, cookie: string) =>
  ctx.auth.handler(jsonPost(path, body, { cookie }))
const get = (path: string, cookie: string) =>
  ctx.auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      headers: { cookie },
    })
  )

/**
 * A refusal for want of membership or permission: a 4xx whose code says so. A request the endpoint could not even parse
 * is not a refusal, so a typo in a test cannot pass for isolation.
 */
async function refused(response: Response) {
  if (response.status < 400 || response.status >= 500) return false
  const body = (await response.json().catch(() => ({}))) as {
    code?: string
    message?: string
  }
  if (process.env.DEBUG_REFUSED)
    console.log("REFUSED", response.status, JSON.stringify(body))
  return /not.a.member|not.found|not.allowed|unauthorized|forbidden|not.the.recipient/i.test(
    `${body.code ?? ""} ${body.message ?? ""}`
  )
}

async function createWorkspace(cookie: string, name: string) {
  const response = await post(
    "/organization/create",
    { name, slug: name.toLowerCase() },
    cookie
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

beforeAll(async () => {
  ctx = await setup()
  alice = await signIn("alice@alpha.test")
  bob = await signIn("bob@beta.test")
  alpha = await createWorkspace(alice, "Alpha")
  beta = await createWorkspace(bob, "Beta")
  const invited = await post(
    "/organization/invite-member",
    { email: "mia@alpha.test", role: "member" },
    alice
  )
  expect(invited.status).toBe(200)
  mia = await signIn("mia@alpha.test")
  const alphaInvite = ((await invited.json()) as { id: string }).id
  expect(
    (
      await post(
        "/organization/accept-invitation",
        { invitationId: alphaInvite },
        mia
      )
    ).status
  ).toBe(200)
  const pending = await post(
    "/organization/invite-member",
    { email: "zoe@beta.test", role: "member" },
    bob
  )
  betaInvite = ((await pending.json()) as { id: string }).id
  const [bobMember] = await ctx.db
    .select({ id: schema.member.id })
    .from(schema.member)
    .where(eq(schema.member.organizationId, beta))
  bobMemberId = bobMember!.id
}, 60_000)

describe("a person of Alpha, against Beta", () => {
  it("cannot make Beta their active workspace", async () => {
    expect(
      await refused(
        await post("/organization/set-active", { organizationId: beta }, alice)
      )
    ).toBe(true)
    expect(
      await refused(
        await post(
          "/organization/set-active",
          { organizationSlug: "beta" },
          alice
        )
      )
    ).toBe(true)
    // Better Auth answers a refused switch by clearing the active workspace: the caller ends with none, never Beta's.
    expect(
      await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie: alice }))
    ).toBeNull()
    expect(
      (await post("/organization/set-active", { organizationId: alpha }, alice))
        .status
    ).toBe(200)
    expect(
      (await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie: alice })))
        ?.organizationId
    ).toBe(alpha)
  })

  it("cannot read Beta, its members or its invitations", async () => {
    expect(
      await refused(
        await get(
          `/organization/get-full-organization?organizationId=${beta}`,
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await get(
          `/organization/get-full-organization?organizationSlug=beta`,
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await get(`/organization/list-members?organizationId=${beta}`, alice)
      )
    ).toBe(true)
    expect(
      await refused(
        await get(
          `/organization/list-invitations?organizationId=${beta}`,
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await get(`/organization/get-invitation?id=${betaInvite}`, alice)
      )
    ).toBe(true)
  })

  it("sees only their own workspaces in the list", async () => {
    const response = await get("/organization/list", alice)
    const ids = ((await response.json()) as { id: string }[]).map((o) => o.id)
    expect(ids).toEqual([alpha])
  })

  it("cannot change, delete or invite into Beta", async () => {
    expect(
      await refused(
        await post(
          "/organization/update",
          { organizationId: beta, data: { name: "Owned" } },
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await post("/organization/delete", { organizationId: beta }, alice)
      )
    ).toBe(true)
    expect(
      await refused(
        await post(
          "/organization/invite-member",
          { organizationId: beta, email: "spy@alpha.test", role: "admin" },
          alice
        )
      )
    ).toBe(true)
    const [row] = await ctx.db
      .select()
      .from(schema.organization)
      .where(eq(schema.organization.id, beta))
    expect(row?.name).toBe("Beta")
  })

  it("cannot remove, demote or cancel anything in Beta", async () => {
    expect(
      await refused(
        await post(
          "/organization/remove-member",
          { organizationId: beta, memberIdOrEmail: "bob@beta.test" },
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await post(
          "/organization/update-member-role",
          { organizationId: beta, memberId: bobMemberId, role: "member" },
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await post(
          "/organization/cancel-invitation",
          { invitationId: betaInvite },
          alice
        )
      )
    ).toBe(true)
    const members = await ctx.db
      .select()
      .from(schema.member)
      .where(eq(schema.member.organizationId, beta))
    expect(members.map((m) => m.role)).toEqual(["owner"])
    const [invite] = await ctx.db
      .select()
      .from(schema.invitation)
      .where(eq(schema.invitation.id, betaInvite))
    expect(invite?.status).toBe("pending")
  })

  it("cannot join Beta with an invitation addressed to someone else", async () => {
    expect(
      await refused(
        await post(
          "/organization/accept-invitation",
          { invitationId: betaInvite },
          alice
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await post(
          "/organization/reject-invitation",
          { invitationId: betaInvite },
          alice
        )
      )
    ).toBe(true)
    const members = await ctx.db
      .select()
      .from(schema.member)
      .where(eq(schema.member.organizationId, beta))
    expect(members).toHaveLength(1)
  })
})

describe("inside Alpha, by role", () => {
  it("a member cannot invite, rename, delete or promote themselves", async () => {
    expect(
      await refused(
        await post(
          "/organization/invite-member",
          { email: "friend@x.test", role: "member" },
          mia
        )
      )
    ).toBe(true)
    expect(
      await refused(
        await post("/organization/update", { data: { name: "Mine" } }, mia)
      )
    ).toBe(true)
    expect(
      await refused(
        await post("/organization/delete", { organizationId: alpha }, mia)
      )
    ).toBe(true)
    const [self] = await ctx.db
      .select({ id: schema.member.id })
      .from(schema.member)
      .where(eq(schema.member.role, "member"))
    expect(
      await refused(
        await post(
          "/organization/update-member-role",
          { memberId: self!.id, role: "owner" },
          mia
        )
      )
    ).toBe(true)
    const caller = await getTenantCaller(
      ctx.auth,
      ctx.db,
      new Headers({ cookie: mia })
    )
    expect(caller).toMatchObject({ organizationId: alpha, role: "member" })
  })
})
