import {
  addPersonalMemories,
  addTeamMemory,
  deletePersonalMemory,
  deleteTeamMemory,
  getMemorySettings,
  listPersonalMemories,
  listTeamMemories,
  MemoryInputError,
  recallMemories,
  saveMemorySettings,
  schema,
  updatePersonalMemory,
  updateTeamMemory,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller, type TenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// What Eve remembers (US-4, T-17): a person's facts stay with that person in that workspace, team facts stay in their
// workspace. The tenant is always the one the session names, read through getTenantCaller as the pages read it. Two
// workspaces: Alpha (Alice, owner; Mia, member, who is also in Beta) and Beta (Bob, owner).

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

async function setActive(cookie: string, organizationId: string) {
  const response = await ctx.auth.handler(
    jsonPost("/organization/set-active", { organizationId }, { cookie })
  )
  expect(response.status).toBe(200)
}

const tenant = async (cookie: string) =>
  (await getTenantCaller(ctx.auth, ctx.db, new Headers({ cookie })))!

let alice: TenantCaller
let bob: TenantCaller
let aliceCookie: string
let miaCookie: string
let miaId: string
let alpha: string
let beta: string

beforeAll(async () => {
  ctx = await setup()
  aliceCookie = await signIn("alice@example.com", "Alice Park")
  const bobCookie = await signIn("bob@example.com", "Bob Stone")
  miaCookie = await signIn("mia@example.com", "Mia Ross")
  alpha = await createWorkspace(aliceCookie, "Alpha")
  beta = await createWorkspace(bobCookie, "Beta")
  alice = await tenant(aliceCookie)
  bob = await tenant(bobCookie)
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

describe("personal memory", () => {
  it("is the person's own, in the workspace where it was learned", async () => {
    const [fact] = await addPersonalMemories(ctx.db, alpha, miaId, [
      { text: "Prefers short answers", category: "preferences", source: "you" },
    ])
    const own = await listPersonalMemories(ctx.db, alpha, miaId)
    expect(own.map((m) => m.text)).toEqual(["Prefers short answers"])
    // Alice, in the same workspace, and Mia herself in Beta: none of it.
    expect(await listPersonalMemories(ctx.db, alpha, alice.userId)).toEqual([])
    expect(await listPersonalMemories(ctx.db, beta, miaId)).toEqual([])
    // Nobody else can change or forget it by its id, and neither can Mia from Beta.
    expect(
      await updatePersonalMemory(ctx.db, alpha, alice.userId, fact!.id, {
        text: "Taken",
      })
    ).toBeNull()
    expect(
      await deletePersonalMemory(ctx.db, alpha, alice.userId, fact!.id)
    ).toBe(false)
    expect(
      await updatePersonalMemory(ctx.db, beta, miaId, fact!.id, {
        text: "Taken",
      })
    ).toBeNull()
    expect(await deletePersonalMemory(ctx.db, beta, bob.userId, fact!.id)).toBe(
      false
    )
    expect((await listPersonalMemories(ctx.db, alpha, miaId))[0]?.text).toBe(
      "Prefers short answers"
    )
    expect(
      (
        await updatePersonalMemory(ctx.db, alpha, miaId, fact!.id, {
          text: "Prefers  bullet points ",
        })
      )?.text
    ).toBe("Prefers bullet points")
    expect(await deletePersonalMemory(ctx.db, alpha, miaId, fact!.id)).toBe(
      true
    )
  })

  it("follows the session's active workspace for a person in two", async () => {
    await setActive(miaCookie, alpha)
    const inAlpha = await tenant(miaCookie)
    await addPersonalMemories(ctx.db, inAlpha.organizationId, inAlpha.userId, [
      {
        text: "Works on the Alpha launch",
        category: "projects",
        source: "chat",
        sourceLabel: "Launch plan",
      },
    ])
    await setActive(miaCookie, beta)
    const inBeta = await tenant(miaCookie)
    expect(inBeta.organizationId).toBe(beta)
    expect(
      await listPersonalMemories(ctx.db, inBeta.organizationId, inBeta.userId)
    ).toEqual([])
  })

  it("finds by words, refuses an empty or long fact and an unknown kind", async () => {
    await addPersonalMemories(ctx.db, alpha, alice.userId, [
      {
        text: "Her sister is called Ines",
        category: "people",
        source: "import",
      },
      { text: "Uses 100% oat milk", category: "preferences", source: "import" },
    ])
    expect(
      (await listPersonalMemories(ctx.db, alpha, alice.userId, "ines")).map(
        (m) => m.text
      )
    ).toEqual(["Her sister is called Ines"])
    expect(
      (await listPersonalMemories(ctx.db, alpha, alice.userId, "100%")).length
    ).toBe(1)
    expect(
      (await listPersonalMemories(ctx.db, alpha, alice.userId, "_")).length
    ).toBe(0)
    for (const [fact, code] of [
      [{ text: "  ", category: "people" }, "text"],
      [{ text: "x".repeat(501), category: "people" }, "text"],
      [{ text: "Fine", category: "secrets" }, "category"],
    ] as const)
      await expect(
        addPersonalMemories(ctx.db, alpha, alice.userId, [
          { ...fact, source: "you" } as never,
        ])
      ).rejects.toMatchObject({ code })
    await expect(
      addPersonalMemories(ctx.db, alpha, alice.userId, [
        { text: "", category: "work", source: "you" },
      ])
    ).rejects.toThrow(MemoryInputError)
  })

  it("keeps each person's settings per workspace, saving on its own by default", async () => {
    expect(await getMemorySettings(ctx.db, alpha, miaId)).toEqual({
      save: true,
      askFirst: false,
    })
    await saveMemorySettings(ctx.db, alpha, miaId, {
      save: true,
      askFirst: true,
    })
    expect(await getMemorySettings(ctx.db, alpha, miaId)).toEqual({
      save: true,
      askFirst: true,
    })
    expect(await getMemorySettings(ctx.db, beta, miaId)).toEqual({
      save: true,
      askFirst: false,
    })
    expect(await getMemorySettings(ctx.db, alpha, alice.userId)).toEqual({
      save: true,
      askFirst: false,
    })
  })
})

describe("team memory", () => {
  it("stays in its workspace, whatever the id", async () => {
    const fact = await addTeamMemory(
      ctx.db,
      alpha,
      { userId: alice.userId },
      { text: "Invoices go out on the 1st" }
    )
    expect(fact).toMatchObject({
      channel: null,
      status: "active",
      author: { kind: "person", name: "Alice Park" },
    })
    expect(
      (await listTeamMemories(ctx.db, alpha)).map((m) => m.text)
    ).toContain("Invoices go out on the 1st")
    expect(await listTeamMemories(ctx.db, beta)).toEqual([])
    expect(
      await updateTeamMemory(ctx.db, beta, fact.id, { text: "Taken" })
    ).toBeNull()
    expect(await deleteTeamMemory(ctx.db, beta, fact.id)).toBe(false)
    await expect(
      addTeamMemory(
        ctx.db,
        beta,
        { userId: alice.userId },
        { text: "From outside" }
      )
    ).rejects.toThrow(/Not a member/)
  })

  it("keeps what the agent heard as a suggestion until it is kept", async () => {
    const heard = await addTeamMemory(
      ctx.db,
      alpha,
      { agent: true },
      { text: "Refunds need a manager", channel: "Support" }
    )
    expect(heard).toMatchObject({
      channel: "#support",
      status: "suggested",
      author: { kind: "agent" },
    })
    expect(
      (await listTeamMemories(ctx.db, alpha)).map((m) => m.id)
    ).not.toContain(heard.id)
    expect(
      (await listTeamMemories(ctx.db, alpha, "suggested")).map((m) => m.id)
    ).toEqual([heard.id])
    expect(
      await updateTeamMemory(ctx.db, alpha, heard.id, { status: "active" })
    ).toMatchObject({ status: "active" })
    await expect(
      addTeamMemory(
        ctx.db,
        alpha,
        { userId: alice.userId },
        { text: "Fine", channel: "two words" }
      )
    ).rejects.toMatchObject({
      code: "channel",
    })
  })

  it("recalls the person's facts first, then the team's for the workspace and the turn's channel", async () => {
    const cookie = await signIn("ivo@example.com", "Ivo Hale")
    const gamma = await createWorkspace(cookie, "Gamma")
    const ivo = await tenant(cookie)
    await addPersonalMemories(ctx.db, gamma, ivo.userId, [
      { text: "Writes in Italian", category: "preferences", source: "you" },
    ])
    await addTeamMemory(
      ctx.db,
      gamma,
      { userId: ivo.userId },
      { text: "We are on Rome time" }
    )
    await addTeamMemory(
      ctx.db,
      gamma,
      { userId: ivo.userId },
      { text: "Escalate after two hours", channel: "#support" }
    )
    await addTeamMemory(
      ctx.db,
      gamma,
      { userId: ivo.userId },
      { text: "Ship on Thursdays", channel: "#eng" }
    )
    await addTeamMemory(
      ctx.db,
      gamma,
      { agent: true },
      { text: "Not kept yet" }
    )
    const recalled = await recallMemories(ctx.db, gamma, ivo.userId, "support")
    expect(recalled.person.map((m) => m.text)).toEqual(["Writes in Italian"])
    expect(recalled.team.map((m) => m.text)).toEqual([
      "We are on Rome time",
      "Escalate after two hours",
    ])
    expect(
      (await recallMemories(ctx.db, gamma, ivo.userId)).team.map((m) => m.text)
    ).toEqual(["We are on Rome time"])
    // Gone with the workspace.
    await ctx.db
      .delete(schema.organization)
      .where(eq(schema.organization.id, gamma))
    expect(
      await ctx.db
        .select()
        .from(schema.memory)
        .where(eq(schema.memory.organizationId, gamma))
    ).toEqual([])
  })
})
