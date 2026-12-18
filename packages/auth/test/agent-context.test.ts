import {
  AgentContextInputError,
  getAgentContext,
  saveAgentContext,
  saveAgentContextUses,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Agent context (G3): what a person tells Eve is theirs alone, in one workspace; input that would mislead Eve is
// refused. Two workspaces: Alpha (Alice, owner; Mia, member, also in Beta) and Beta (Bob, owner).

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

const details = {
  agentName: "Ada",
  yourName: "Mia",
  about: "Designer on the mobile team. Short answers, please.",
  email: "mia@example.com",
  phone: "+39 333 000 0000",
  address: "Via Roma 1, Milano",
  birthday: "1990-04-12",
}

describe("agent context", () => {
  it("keeps a person's details to them, in one workspace", async () => {
    expect(await getAgentContext(ctx.db, alpha, miaId)).toBeNull()
    await saveAgentContext(ctx.db, alpha, miaId, {
      ...details,
      about: `  ${details.about}  `,
    })
    await saveAgentContextUses(ctx.db, alpha, miaId, {
      address: true,
      birthday: false,
      learn: false,
    })
    const mine = await getAgentContext(ctx.db, alpha, miaId)
    expect(mine?.details).toEqual(details)
    expect(mine?.uses).toEqual({ address: true, birthday: false, learn: false })
    // The same person in another workspace, and another person in the same one: nothing.
    expect(await getAgentContext(ctx.db, beta, miaId)).toBeNull()
    expect(await getAgentContext(ctx.db, alpha, aliceId)).toBeNull()
    // Saving the details again keeps the switches.
    await saveAgentContext(ctx.db, alpha, miaId, { ...details, phone: "" })
    expect((await getAgentContext(ctx.db, alpha, miaId))?.uses.address).toBe(
      true
    )
  })

  it("refuses a wrong address, an impossible birthday and text that is too long", async () => {
    const save = (over: Partial<typeof details>) =>
      saveAgentContext(ctx.db, alpha, aliceId, { ...details, ...over })
    await expect(save({ email: "not an address" })).rejects.toBeInstanceOf(
      AgentContextInputError
    )
    await expect(save({ birthday: "1990-02-30" })).rejects.toBeInstanceOf(
      AgentContextInputError
    )
    await expect(save({ birthday: "2999-01-01" })).rejects.toBeInstanceOf(
      AgentContextInputError
    )
    await expect(save({ about: "x".repeat(2001) })).rejects.toBeInstanceOf(
      AgentContextInputError
    )
    expect(await getAgentContext(ctx.db, alpha, aliceId)).toBeNull()
  })
})
