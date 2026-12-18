import {
  addDataRole,
  dataAccessFor,
  dataRoleCandidates,
  DataRoleInputError,
  listDataRoles,
  removeDataRole,
  schema,
  updateDataRole,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Data roles (H12): a role for a member of the workspace or a Slack channel, one per subject and workspace, with only
// the sources and levels the page offers; another workspace neither sees nor changes them; a person who leaves drops
// off the list. Two workspaces: Alpha (Alice, owner) and Beta (Bob, owner).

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
  bob = await idOf("bob@example.com")
})

describe("data roles", () => {
  it("gives a role to a member or a channel, once, with only the offered levels", async () => {
    expect(await dataRoleCandidates(ctx.db, alpha)).toEqual([
      { id: alice, name: "Alice Park" },
    ])
    const person = await addDataRole(ctx.db, alpha, alice, {
      kind: "person",
      subject: alice,
      role: "  Finance  lead ",
      access: {
        documents: "read",
        tasks: "own",
        wiki: "everything",
        other: "read",
      },
    })
    expect(person).toMatchObject({
      name: "Alice Park",
      role: "Finance lead",
      access: {
        documents: "read",
        wiki: "none",
        library: "none",
        tasks: "own",
        "team-memory": "none",
      },
    })
    expect(await dataRoleCandidates(ctx.db, alpha)).toEqual([])
    // Bob is not in Alpha; a name Slack would not allow; an empty role; a second role for the same subject.
    for (const input of [
      { kind: "person" as const, subject: bob, role: "Ops" },
      { kind: "channel" as const, subject: "Support Team", role: "Ops" },
      { kind: "channel" as const, subject: "#support", role: "  " },
      { kind: "person" as const, subject: alice, role: "Ops" },
    ])
      await expect(
        addDataRole(ctx.db, alpha, alice, { ...input, access: {} })
      ).rejects.toBeInstanceOf(DataRoleInputError)
    await addDataRole(ctx.db, alpha, alice, {
      kind: "channel",
      subject: "#Support",
      role: "Support",
      access: { documents: "read" },
    })
    expect(
      (await listDataRoles(ctx.db, alpha)).map((r) => [r.kind, r.name])
    ).toEqual([
      ["person", "Alice Park"],
      ["channel", "#support"],
    ])
  })

  it("keeps each workspace's roles to itself", async () => {
    const [role] = await listDataRoles(ctx.db, alpha)
    expect(await listDataRoles(ctx.db, beta)).toEqual([])
    expect(
      await updateDataRole(ctx.db, beta, bob, role!.id, {
        role: "Taken",
        access: {},
      })
    ).toBeNull()
    expect(await removeDataRole(ctx.db, beta, role!.id)).toBeNull()
    expect(
      await updateDataRole(ctx.db, alpha, alice, role!.id, {
        role: "Owner",
        access: { wiki: "read" },
      })
    ).toEqual({ kind: "person", name: "Alice Park" })
    expect((await listDataRoles(ctx.db, alpha))[0]).toMatchObject({
      role: "Owner",
      access: { documents: "none", wiki: "read" },
    })
  })

  it("tells Eve what to read for a person or a channel, in their workspace only, with careful defaults", async () => {
    expect(await dataAccessFor(ctx.db, alpha, "person", alice)).toMatchObject({
      documents: "none",
      wiki: "read",
    })
    expect(await dataAccessFor(ctx.db, beta, "person", alice)).toEqual({
      documents: "own",
      wiki: "own",
      library: "own",
      tasks: "own",
      "team-memory": "own",
    })
    expect(
      await dataAccessFor(ctx.db, alpha, "channel", "#Support")
    ).toMatchObject({ documents: "read", wiki: "none" })
    for (const [org, channel] of [
      [alpha, "#general"],
      [beta, "#support"],
    ] as const)
      expect(
        Object.values(await dataAccessFor(ctx.db, org, "channel", channel))
      ).toEqual(["none", "none", "none", "none", "none"])
  })

  it("drops a person who leaves the workspace", async () => {
    await ctx.db
      .delete(schema.member)
      .where(
        and(
          eq(schema.member.organizationId, alpha),
          eq(schema.member.userId, alice)
        )
      )
    expect((await listDataRoles(ctx.db, alpha)).map((r) => r.name)).toEqual([
      "#support",
    ])
  })
})
