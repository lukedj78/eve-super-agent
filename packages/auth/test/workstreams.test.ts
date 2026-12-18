import {
  forgetWorkstream,
  keepWorkstream,
  listWorkstreams,
  schema,
  WorkstreamInputError,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Ongoing work (F11): what Eve remembers of work that spans many chats belongs to one person in one workspace. Two
// workspaces: Alpha (Alice, owner; Mia, member, also in Beta) and Beta (Bob, owner).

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
let bobId: string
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
  bobId = (await getTenantCaller(
    ctx.auth,
    ctx.db,
    new Headers({ cookie: bobCookie })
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

const launch = {
  name: "Studio 2.0 launch",
  status: "waiting" as const,
  summary: "The blog post and the press kit are drafted.",
  nextStep: "Your review of the blog post",
  chatId: "chat-1",
}

describe("ongoing work", () => {
  it("is the person's own, in the workspace where it happened", async () => {
    const id = await keepWorkstream(ctx.db, alpha, miaId, launch)
    expect(
      (await listWorkstreams(ctx.db, alpha, miaId)).map((w) => w.id)
    ).toEqual([id])
    for (const [organizationId, userId] of [
      [alpha, aliceId],
      [beta, miaId],
      [beta, bobId],
    ] as const) {
      expect(await listWorkstreams(ctx.db, organizationId, userId)).toEqual([])
      expect(await forgetWorkstream(ctx.db, organizationId, userId, id!)).toBe(
        false
      )
      expect(
        await keepWorkstream(ctx.db, organizationId, userId, {
          ...launch,
          id: id!,
        })
      ).toBeNull()
    }
    await expect(keepWorkstream(ctx.db, alpha, bobId, launch)).rejects.toThrow()
    expect((await listWorkstreams(ctx.db, alpha, miaId))[0]).toMatchObject({
      name: "Studio 2.0 launch",
      chatIds: ["chat-1"],
    })
  })

  it("keeps up as the agent works, and is forgotten on request", async () => {
    const id = (await keepWorkstream(ctx.db, alpha, aliceId, {
      ...launch,
      name: "Team offsite",
      status: "active",
    }))!
    await keepWorkstream(ctx.db, alpha, aliceId, {
      id,
      name: "Team offsite in March",
      status: "waiting",
      summary: "Three venues shortlisted.",
      chatId: "chat-2",
    })
    await keepWorkstream(ctx.db, alpha, aliceId, {
      id,
      name: "Team offsite in March",
      status: "waiting",
      summary: "Three venues shortlisted.",
      chatId: "chat-2",
    })
    expect((await listWorkstreams(ctx.db, alpha, aliceId))[0]).toMatchObject({
      name: "Team offsite in March",
      status: "waiting",
      nextStep: null,
      chatIds: ["chat-2", "chat-1"],
    })
    await expect(
      keepWorkstream(ctx.db, alpha, aliceId, { ...launch, name: " " })
    ).rejects.toThrow(WorkstreamInputError)
    expect(await forgetWorkstream(ctx.db, alpha, aliceId, id)).toBe(true)
    expect(await listWorkstreams(ctx.db, alpha, aliceId)).toEqual([])
  })
})
