import {
  BrandInputError,
  getBrand,
  proposeBrand,
  restoreBrand,
  reviewBrandProposal,
  saveBrand,
  schema,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Brand context (F8): one document per workspace, never rewritten. The tenant is always the one the session names,
// read through getTenantCaller as the pages read it. Two workspaces: Alpha (Alice, owner; Mia, member, also in Beta)
// and Beta (Bob, owner).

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

const voice = (body: string) => [{ id: "voice", body }]

describe("brand context", () => {
  it("stays in its workspace", async () => {
    expect(await getBrand(ctx.db, alpha)).toBeNull()
    await saveBrand(ctx.db, alpha, aliceId, {
      sections: [
        { id: "voice", body: " Friendly and precise. " },
        { id: "audience", body: "Design teams in Europe." },
        { id: "unknown", body: "Dropped" },
      ],
      note: "First draft",
    })
    const brand = await getBrand(ctx.db, alpha)
    expect(brand).toMatchObject({
      version: 1,
      sections: [
        { id: "voice", body: "Friendly and precise." },
        { id: "audience", body: "Design teams in Europe." },
      ],
      author: { kind: "person", name: "Alice Park" },
    })
    expect(await getBrand(ctx.db, beta)).toBeNull()
    // Someone outside the workspace cannot write it; another workspace cannot restore its versions.
    await expect(
      saveBrand(ctx.db, alpha, bobId, { sections: voice("Taken over") })
    ).rejects.toThrow()
    await expect(restoreBrand(ctx.db, beta, bobId, 1)).rejects.toThrow(
      BrandInputError
    )
    expect((await getBrand(ctx.db, alpha))?.version).toBe(1)
  })

  it("refuses an empty document", async () => {
    await expect(
      saveBrand(ctx.db, alpha, aliceId, { sections: voice("   ") })
    ).rejects.toMatchObject({ code: "empty" })
    await expect(
      saveBrand(ctx.db, alpha, aliceId, { sections: voice("x".repeat(2001)) })
    ).rejects.toMatchObject({ code: "body" })
  })

  it("keeps every version: edits and restores add one", async () => {
    await saveBrand(ctx.db, alpha, miaId, {
      sections: voice("Short sentences."),
      note: "Shorter",
    })
    expect(await restoreBrand(ctx.db, alpha, aliceId, 1)).toBe(3)
    const brand = (await getBrand(ctx.db, alpha))!
    expect(brand.versions.map((v) => [v.version, v.restoredFrom])).toEqual([
      [3, 1],
      [2, null],
      [1, null],
    ])
    expect(brand.sections[0]?.body).toBe("Friendly and precise.")
  })

  it("waits for a person before the agent's change counts", async () => {
    const first = await proposeBrand(ctx.db, alpha, {
      sections: voice("Never say users."),
      reason: "Reviewers keep changing users to people.",
      note: "Words to avoid",
    })
    const second = await proposeBrand(ctx.db, alpha, {
      sections: voice("Say people, never users."),
      reason: "Reviewers keep changing users to people.",
      note: "Words to avoid",
    })
    let brand = (await getBrand(ctx.db, alpha))!
    // The newer proposal replaces the older; neither is current yet.
    expect(brand.version).toBe(3)
    expect(brand.proposal).toMatchObject({ id: second })
    expect(
      await reviewBrandProposal(ctx.db, alpha, aliceId, first, "approve")
    ).toBe(false)
    // Another workspace cannot decide it.
    expect(
      await reviewBrandProposal(ctx.db, beta, bobId, second, "approve")
    ).toBe(false)
    expect(
      await reviewBrandProposal(ctx.db, alpha, aliceId, second, "approve")
    ).toBe(true)
    brand = (await getBrand(ctx.db, alpha))!
    expect(brand).toMatchObject({
      version: 4,
      proposal: null,
      author: { kind: "agent", approvedBy: "Alice Park" },
    })
    const third = await proposeBrand(ctx.db, alpha, {
      sections: voice("Use exclamation marks!"),
      reason: "A guess.",
      note: "",
    })
    expect(
      await reviewBrandProposal(ctx.db, alpha, aliceId, third, "decline")
    ).toBe(true)
    brand = (await getBrand(ctx.db, alpha))!
    expect(brand.proposal).toBeNull()
    expect(brand.versions).toHaveLength(4)
  })
})
