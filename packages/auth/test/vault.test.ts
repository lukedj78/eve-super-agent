import {
  addBrowserIdentity,
  connectPasswordManager,
  createLoginRequest,
  createVaultLink,
  decideLoginRequest,
  deleteVaultItem,
  disconnectPasswordManager,
  getBrowserSettings,
  importVaultLogins,
  listBrowserIdentities,
  listVault,
  parseLoginsCsv,
  readLoginRequest,
  readPasswordManagerToken,
  readVaultPassword,
  saveBrowserRules,
  saveVaultItem,
  schema,
  setWalletCard,
  signOutBrowserIdentity,
  siteOf,
  vaultLinkOpenUntil,
  VaultInputError,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Vault (G9), browser (G8) and sign-in approvals (G7): everything is the person's own in one workspace; passwords and
// the password manager's token are sealed and never listed; a card never keeps more than its last four digits; links
// open only for their person and only in their time. Two workspaces: Alpha (Alice, owner) and Beta (Bob, owner).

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
  ;[alice, bob] = (await Promise.all(
    ["alice", "bob"].map((name) => idOf(`${name}@example.com`))
  )) as [string, string]
})

const SECRET = "a-test-server-secret-of-at-least-32-characters"

describe("vault", () => {
  it("keeps items private to their person and workspace, with sealed passwords", async () => {
    const id = await saveVaultItem(ctx.db, SECRET, alpha, alice, {
      kind: "login",
      site: "https://www.Shop.example/account",
      username: "alice@example.com",
      password: "correct horse battery staple",
    })
    const [row] = await ctx.db.select().from(schema.vaultItem)
    expect(JSON.stringify(row)).not.toContain("battery")
    const vault = await listVault(ctx.db, alpha, alice)
    expect(vault.logins.map((l) => [l.site, l.username])).toEqual([
      ["shop.example", "alice@example.com"],
    ])
    expect(JSON.stringify(vault)).not.toContain("battery")
    expect(await readVaultPassword(ctx.db, SECRET, alpha, alice, id)).toBe(
      "correct horse battery staple"
    )
    expect(await listVault(ctx.db, beta, alice)).toMatchObject({ logins: [] })
    expect(await listVault(ctx.db, alpha, bob)).toMatchObject({ logins: [] })
    expect(await readVaultPassword(ctx.db, SECRET, alpha, bob, id)).toBeNull()
    // Changing the username without a password keeps the saved one; another person cannot change or delete it.
    await saveVaultItem(
      ctx.db,
      SECRET,
      alpha,
      alice,
      { kind: "login", site: "shop.example", username: "a@example.com" },
      id
    )
    expect(await readVaultPassword(ctx.db, SECRET, alpha, alice, id)).toBe(
      "correct horse battery staple"
    )
    await expect(
      saveVaultItem(
        ctx.db,
        SECRET,
        alpha,
        bob,
        { kind: "login", site: "x.example", username: "b", password: "p" },
        id
      )
    ).rejects.toThrow(VaultInputError)
    expect(await deleteVaultItem(ctx.db, alpha, bob, id)).toBe(false)
    expect(await deleteVaultItem(ctx.db, alpha, alice, id)).toBe(true)
  })

  it("keeps only a card's last four digits, and one card as the wallet", async () => {
    await expect(
      saveVaultItem(ctx.db, SECRET, alpha, alice, {
        kind: "card",
        brand: "Visa",
        last4: "4242424242424242",
        holder: "Alice Park",
        expires: "08/28",
      })
    ).rejects.toThrow(VaultInputError)
    await expect(
      saveVaultItem(ctx.db, SECRET, alpha, alice, {
        kind: "card",
        brand: "Visa",
        last4: "4242",
        holder: "Alice Park",
        expires: "13/28",
      })
    ).rejects.toThrow(VaultInputError)
    const visa = await saveVaultItem(ctx.db, SECRET, alpha, alice, {
      kind: "card",
      brand: "Visa",
      last4: "4242",
      holder: "Alice Park",
      expires: "08/28",
      primary: true,
    })
    const mc = await saveVaultItem(ctx.db, SECRET, alpha, alice, {
      kind: "card",
      brand: "Mastercard",
      last4: "0137",
      holder: "Alpha",
      expires: "02/27",
      primary: true,
    })
    const primary = async () =>
      (await listVault(ctx.db, alpha, alice)).cards
        .filter((c) => c.primary)
        .map((c) => c.id)
    expect(await primary()).toEqual([mc])
    await setWalletCard(ctx.db, alpha, alice, visa)
    expect(await primary()).toEqual([visa])
    // Another person's card id changes nothing of Alice's.
    await setWalletCard(ctx.db, alpha, bob, mc)
    expect(await primary()).toEqual([visa])
    await setWalletCard(ctx.db, alpha, alice, null)
    expect(await primary()).toEqual([])
  })

  it("imports a browser's passwords CSV, updating logins it already has", async () => {
    const csv =
      'name,url,username,password,note\r\nShop,https://shop.example/login,alice@example.com,"pa,ss""1",\r\nNo password,https://x.example,bob,,\r\nTrips,trips.example,alice,pw2,\r\n'
    const parsed = parseLoginsCsv(csv)
    expect(parsed).toEqual({
      logins: [
        {
          site: "shop.example",
          username: "alice@example.com",
          password: 'pa,ss"1',
        },
        { site: "trips.example", username: "alice", password: "pw2" },
      ],
      skipped: 1,
    })
    expect(parseLoginsCsv("a,b\n1,2")).toEqual({ logins: [], skipped: 1 })
    expect(
      await importVaultLogins(ctx.db, SECRET, alpha, alice, parsed.logins)
    ).toEqual({ added: 2, updated: 0 })
    expect(
      await importVaultLogins(ctx.db, SECRET, alpha, alice, [
        {
          site: "https://shop.example",
          username: "alice@example.com",
          password: "new",
        },
      ])
    ).toEqual({ added: 0, updated: 1 })
    const shop = (await listVault(ctx.db, alpha, alice)).logins.find(
      (l) => l.site === "shop.example"
    )!
    expect(await readVaultPassword(ctx.db, SECRET, alpha, alice, shop.id)).toBe(
      "new"
    )
    expect(siteOf("HTTP://WWW.Example.com:8080/x")).toBe("example.com")
  })

  it("opens a private link only for its person and only for fifteen minutes", async () => {
    const now = new Date(Date.UTC(2026, 11, 1, 9, 0))
    const { token, expiresAt } = await createVaultLink(
      ctx.db,
      alpha,
      alice,
      now
    )
    const [row] = await ctx.db.select().from(schema.vaultLink)
    expect(JSON.stringify(row)).not.toContain(token)
    expect(await vaultLinkOpenUntil(ctx.db, token, alpha, alice, now)).toEqual(
      expiresAt
    )
    expect(expiresAt.getTime() - now.getTime()).toBe(15 * 60_000)
    expect(await vaultLinkOpenUntil(ctx.db, token, alpha, bob, now)).toBeNull()
    expect(await vaultLinkOpenUntil(ctx.db, token, beta, alice, now)).toBeNull()
    expect(
      await vaultLinkOpenUntil(ctx.db, token, alpha, alice, expiresAt)
    ).toBeNull()
    expect(
      await vaultLinkOpenUntil(ctx.db, "made-up", alpha, alice, now)
    ).toBeNull()
  })
})

describe("sign-in approvals", () => {
  it("lets only the person answer, once, within ten minutes", async () => {
    const now = new Date(Date.UTC(2026, 11, 1, 10, 0))
    const input = {
      site: "billing.example",
      account: "alice@example.com",
      source: "manager" as const,
      vault: "Work vault",
      reason: "To download the invoice.",
      chat: "Invoices",
    }
    const { token } = await createLoginRequest(ctx.db, alpha, alice, input, now)
    expect(
      JSON.stringify(await ctx.db.select().from(schema.loginRequest))
    ).not.toContain(token)
    expect(await readLoginRequest(ctx.db, token, alice, now)).toMatchObject({
      site: "billing.example",
      state: "waiting",
    })
    // Someone else does not see it and cannot answer it.
    expect(await readLoginRequest(ctx.db, token, bob, now)).toBeNull()
    expect(
      await decideLoginRequest(ctx.db, token, bob, "approved", now)
    ).toBeNull()
    expect(
      await decideLoginRequest(ctx.db, token, alice, "denied", now)
    ).toMatchObject({ state: "denied" })
    // The answer stands.
    expect(
      await decideLoginRequest(ctx.db, token, alice, "approved", now)
    ).toMatchObject({ state: "denied" })
    const late = await createLoginRequest(ctx.db, alpha, alice, input, now)
    const after = new Date(now.getTime() + 10 * 60_000)
    expect(
      await decideLoginRequest(ctx.db, late.token, alice, "approved", after)
    ).toMatchObject({ state: "expired" })
  })
})

describe("browser", () => {
  it("keeps identities, rules and the password manager per person", async () => {
    const id = await addBrowserIdentity(ctx.db, alpha, alice, {
      name: "Work account",
      site: "https://billing.example",
      login: "alice@example.com",
      source: "manager",
    })
    await ctx.db.update(schema.browserIdentity).set({ status: "signed-in" })
    expect(await listBrowserIdentities(ctx.db, alpha, bob)).toEqual([])
    expect(await signOutBrowserIdentity(ctx.db, alpha, bob, id)).toBe(false)
    expect(await signOutBrowserIdentity(ctx.db, alpha, alice, id)).toBe(true)
    expect(await listBrowserIdentities(ctx.db, alpha, alice)).toMatchObject([
      { site: "billing.example", status: "signed-out" },
    ])

    expect(await getBrowserSettings(ctx.db, alpha, alice)).toEqual({
      askSignIn: true,
      purchaseLimit: 100,
      keepDays: 7,
      manager: null,
    })
    await saveBrowserRules(ctx.db, alpha, alice, {
      askSignIn: false,
      purchaseLimit: 400,
      keepDays: 30,
    })
    await expect(
      saveBrowserRules(ctx.db, alpha, alice, {
        askSignIn: false,
        purchaseLimit: -1,
        keepDays: 30,
      })
    ).rejects.toThrow(VaultInputError)
    await connectPasswordManager(ctx.db, SECRET, alpha, alice, {
      vault: "Work vault",
      token: "ops_secret-token-of-the-manager",
    })
    expect(await getBrowserSettings(ctx.db, alpha, alice)).toEqual({
      askSignIn: false,
      purchaseLimit: 400,
      keepDays: 30,
      manager: "Work vault",
    })
    expect(
      JSON.stringify(await ctx.db.select().from(schema.browserSettings))
    ).not.toContain("secret-token")
    expect(await readPasswordManagerToken(ctx.db, SECRET, alpha, alice)).toBe(
      "ops_secret-token-of-the-manager"
    )
    expect(
      await readPasswordManagerToken(ctx.db, SECRET, alpha, bob)
    ).toBeNull()
    expect(await getBrowserSettings(ctx.db, beta, alice)).toMatchObject({
      manager: null,
    })
    await disconnectPasswordManager(ctx.db, alpha, alice)
    expect(
      await readPasswordManagerToken(ctx.db, SECRET, alpha, alice)
    ).toBeNull()
  })
})
