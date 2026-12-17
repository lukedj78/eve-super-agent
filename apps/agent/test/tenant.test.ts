import { describe, expect, it, vi } from "vitest"

const getTenantSettings = vi.fn(async (_db: unknown, tenantId: string) => ({
  model: "anthropic/claude-opus-5.5",
  instructions: `Settings of ${tenantId}`,
  disabledTools: [] as string[],
}))
vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
  getTenantSettings,
}))

const { appSession } = await import("../agent/lib/app-auth")
const { requireTenantCaller, tenantCaller } =
  await import("../agent/lib/tenant")
const { tenantSettings } = await import("../agent/lib/tenant-settings")
const { DEFAULT_TENANT_SETTINGS } = await import("@eve-super-agent/db")

type Auth = {
  principalType: string
  principalId: string
  attributes: Record<string, unknown>
}
const ctxFor = (auth: Auth | null) =>
  ({
    session: { auth: { current: auth } },
    turn: { id: "turn-1" },
    memo: async (_key: unknown, fn: () => unknown) => fn(),
  }) as never

const user = (tenantId: string | undefined, id = "u1"): Auth => ({
  principalType: "user",
  principalId: id,
  attributes: tenantId ? { tenantId, role: "admin" } : {},
})

describe("route auth from the app's session", () => {
  const caller = {
    userId: "u1",
    email: "a@x.com",
    name: "A",
    organizationId: "org-a",
    role: "owner",
  }
  const request = (cookie?: string) =>
    new Request("http://x/eve/v1/session", {
      headers: cookie ? { cookie } : {},
    })

  it("skips a request with no cookie without reading anything", async () => {
    const read = vi.fn()
    expect(await appSession(() => read)(request())).toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it("puts the verified workspace on the principal", async () => {
    const result = await appSession(() => async () => caller)(request("c=1"))
    expect(result).toMatchObject({
      principalType: "user",
      principalId: "u1",
      attributes: { tenantId: "org-a", role: "owner" },
    })
  })

  it("makes the same person a different principal in each workspace, so a chat stays in its workspace", async () => {
    const inAlpha = await appSession(() => async () => caller)(request("c=1"))
    const inBeta = await appSession(() => async () => ({
      ...caller,
      organizationId: "org-b",
    }))(request("c=1"))
    expect(inAlpha).toMatchObject({ subject: "workspace:org-a:user:u1" })
    expect(inBeta).toMatchObject({ subject: "workspace:org-b:user:u1" })
    expect(inAlpha).toMatchObject({ principalId: "u1" })
    expect(inBeta).toMatchObject({ principalId: "u1" })
  })

  it("skips, and does not throw, when there is no session, no workspace, or the reader fails", async () => {
    expect(await appSession(() => async () => null)(request("c=1"))).toBeNull()
    expect(await appSession(() => null)(request("c=1"))).toBeNull()
    const failing = async () => {
      throw new Error("database down")
    }
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    expect(await appSession(() => failing)(request("c=1"))).toBeNull()
  })
})

describe("the tenant of a turn", () => {
  it("comes from a signed-in user's attributes only", () => {
    expect(tenantCaller(ctxFor(user("org-a")))).toEqual({
      tenantId: "org-a",
      userId: "u1",
      role: "admin",
    })
  })

  it("is absent for no caller, a service caller or a user without a workspace", () => {
    expect(tenantCaller(ctxFor(null))).toBeNull()
    expect(
      tenantCaller(ctxFor({ ...user("org-a"), principalType: "service" }))
    ).toBeNull()
    expect(tenantCaller(ctxFor(user(undefined)))).toBeNull()
    expect(
      tenantCaller(ctxFor({ ...user("org-a"), attributes: { tenantId: 42 } }))
    ).toBeNull()
  })

  it("makes a tool that needs it fail closed", () => {
    expect(() => requireTenantCaller(ctxFor(null))).toThrow(/workspace member/)
    expect(requireTenantCaller(ctxFor(user("org-a"))).tenantId).toBe("org-a")
  })
})

describe("tenant settings", () => {
  it("reads the settings of the verified tenant, each tenant its own", async () => {
    getTenantSettings.mockClear()
    process.env.DATABASE_URL = "postgres://test"
    const a = await tenantSettings(ctxFor(user("org-a")))
    const b = await tenantSettings(ctxFor(user("org-b", "u2")))
    expect(a.instructions).toBe("Settings of org-a")
    expect(b.instructions).toBe("Settings of org-b")
    expect(getTenantSettings.mock.calls.map((c) => c[1])).toEqual([
      "org-a",
      "org-b",
    ])
  })

  it("gives the defaults, and reads no database, to a caller with no workspace", async () => {
    getTenantSettings.mockClear()
    process.env.DATABASE_URL = "postgres://test"
    expect(await tenantSettings(ctxFor(null))).toEqual(DEFAULT_TENANT_SETTINGS)
    expect(
      await tenantSettings(
        ctxFor({ ...user("org-a"), principalType: "service" })
      )
    ).toEqual(DEFAULT_TENANT_SETTINGS)
    expect(getTenantSettings).not.toHaveBeenCalled()
  })

  it("keys the saved result on the tenant and the turn, so a change reaches the next turn", async () => {
    process.env.DATABASE_URL = "postgres://test"
    const keys: unknown[] = []
    const ctx = {
      ...(ctxFor(user("org-a")) as object),
      memo: async (key: unknown, fn: () => unknown) => {
        keys.push(key)
        return fn()
      },
    } as never
    await tenantSettings(ctx)
    expect(keys).toEqual([["tenant-settings", "org-a", "turn-1"]])
  })
})
