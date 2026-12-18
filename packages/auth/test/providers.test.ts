import {
  getModelRouting,
  listProviderKeys,
  openSecret,
  providerCheckOutcome,
  ProviderKeyInputError,
  readProviderKey,
  removeProviderKey,
  saveProviderKey,
  schema,
  sealSecret,
  setModelRoute,
  setProviderStatus,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

// Model providers (H3): a key is sealed for its workspace and provider, never listed, opened only where it was saved;
// a job goes only to a provider whose key works. Two workspaces: Alpha (Alice, owner; Mia, member, also in Beta) and Beta (Bob, owner).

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

describe("secrets", () => {
  it("opens a sealed value only with the same secret, purpose and scope", () => {
    const sealed = sealSecret(SECRET, "provider-key", "alpha:x", "sk-123")
    expect(JSON.stringify(sealed)).not.toContain("sk-123")
    expect(openSecret(SECRET, "provider-key", "alpha:x", sealed)).toBe("sk-123")
    expect(() => openSecret(SECRET, "provider-key", "beta:x", sealed)).toThrow()
    expect(() =>
      openSecret(`${SECRET}-other`, "provider-key", "alpha:x", sealed)
    ).toThrow()
    expect(() => sealSecret("short", "provider-key", "alpha:x", "v")).toThrow()
  })
})

describe("model providers", () => {
  it("keeps keys sealed in their workspace and routes jobs only to a working one", async () => {
    const alice = { id: aliceId, name: "Alice Park" }
    expect(
      await saveProviderKey(
        ctx.db,
        SECRET,
        alpha,
        alice,
        "anthropic",
        " sk-ant-1 "
      )
    ).toBe(false)
    expect(
      await saveProviderKey(
        ctx.db,
        SECRET,
        alpha,
        alice,
        "anthropic",
        "sk-ant-2"
      )
    ).toBe(true)
    const [row] = await ctx.db.select().from(schema.providerKey)
    expect(JSON.stringify(row)).not.toContain("sk-ant")
    const listed = await listProviderKeys(ctx.db, alpha)
    expect(listed.map((k) => [k.provider, k.status, k.savedByName])).toEqual([
      ["anthropic", "unchecked", "Alice Park"],
    ])
    expect(JSON.stringify(listed)).not.toContain("sk-ant")
    expect(await readProviderKey(ctx.db, SECRET, alpha, "anthropic")).toBe(
      "sk-ant-2"
    )
    expect(await readProviderKey(ctx.db, SECRET, beta, "anthropic")).toBeNull()
    expect(await listProviderKeys(ctx.db, beta)).toEqual([])
    // A ciphertext moved to another workspace does not open there.
    await ctx.db
      .insert(schema.providerKey)
      .values({ ...row!, organizationId: beta })
    await expect(
      readProviderKey(ctx.db, SECRET, beta, "anthropic")
    ).rejects.toThrow()
    await removeProviderKey(ctx.db, beta, "anthropic")

    await expect(
      setModelRoute(ctx.db, alpha, aliceId, "chat", "anthropic")
    ).rejects.toThrow()
    await setProviderStatus(ctx.db, alpha, "anthropic", "working")
    expect(
      await setModelRoute(ctx.db, alpha, aliceId, "chat", "anthropic")
    ).toBeNull()
    expect(await getModelRouting(ctx.db, alpha)).toEqual({ chat: "anthropic" })
    expect(await getModelRouting(ctx.db, beta)).toEqual({})
    expect(await removeProviderKey(ctx.db, alpha, "anthropic")).toBe(true)
    expect(await getModelRouting(ctx.db, alpha)).toEqual({})

    await expect(
      saveProviderKey(ctx.db, SECRET, alpha, alice, "openai", "   ")
    ).rejects.toBeInstanceOf(ProviderKeyInputError)
    await expect(
      saveProviderKey(ctx.db, SECRET, alpha, alice, "nope" as never, "k")
    ).rejects.toBeInstanceOf(ProviderKeyInputError)
  })
})

describe("the key check", () => {
  it("reads a provider's answer as working, rejected or not reached", () => {
    expect(providerCheckOutcome("anthropic", 200)).toBe("working")
    expect(providerCheckOutcome("openai", 401)).toBe("rejected")
    expect(providerCheckOutcome("mistral", 403)).toBe("rejected")
    expect(providerCheckOutcome("google", 400)).toBe("rejected")
    expect(providerCheckOutcome("anthropic", 400)).toBe("unreachable")
    expect(providerCheckOutcome("openai", 429)).toBe("unreachable")
    expect(providerCheckOutcome("google", 503)).toBe("unreachable")
  })
})
