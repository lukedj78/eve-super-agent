import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// How Eve reaches its models (T-21): the order of the deployment's providers, a missing or refused key skipped and
// reported, the workspace's own Anthropic key when it sent the job there. No model is ever called: the key check is a
// stand-in for the providers' free list-of-models call, and the models are built, never run.

const db = {
  getModelRouting: vi.fn(),
  listProviderKeys: vi.fn(),
  readProviderKey: vi.fn(),
  saveModelProviderStatus: vi.fn(),
}
vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
  ...db,
}))

const {
  anthropicModelId,
  checkProviders,
  hasCredentials,
  keyCheck,
  modelFor,
  modelOn,
  OPENCODE_GO_DEFAULT_CONTEXT,
  providerOrder,
  resetKeyChecks,
  resolveProvider,
  markRefused,
  CHECK_TTL_MS,
} = await import("../agent/lib/models")

const answering = (status: number) =>
  vi.fn<(url: string, init?: unknown) => Promise<{ status: number }>>(
    async () => ({ status })
  )
const ctxFor = (tenantId?: string) =>
  ({
    session: {
      id: "s1",
      auth: {
        current: {
          principalType: "user",
          principalId: "mia",
          attributes: tenantId ? { tenantId, role: "member" } : {},
        },
      },
    },
    turn: { id: "t1" },
    memo: (_key: unknown, fn: () => unknown) => fn(),
  }) as never

beforeEach(() => {
  resetKeyChecks()
  for (const name of [
    "ANTHROPIC_API_KEY",
    "AI_GATEWAY_API_KEY",
    "VERCEL_OIDC_TOKEN",
    "OPENCODE_API_KEY",
    "EVE_MODEL_PROVIDERS",
    "DATABASE_URL",
  ])
    vi.stubEnv(name, "")
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret")
  db.saveModelProviderStatus.mockResolvedValue(undefined)
  db.getModelRouting.mockResolvedValue({})
  db.listProviderKeys.mockResolvedValue([])
  db.readProviderKey.mockResolvedValue(null)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("the deployment's providers", () => {
  it("try Anthropic, then the Gateway, then OpenCode Go, unless EVE_MODEL_PROVIDERS says otherwise", () => {
    expect(providerOrder({})).toEqual(["anthropic", "gateway", "opencode-go"])
    expect(
      providerOrder({ EVE_MODEL_PROVIDERS: "opencode-go, gateway, nope" })
    ).toEqual(["opencode-go", "gateway"])
  })

  it("need their key, or Vercel's own credential for the Gateway", () => {
    expect(hasCredentials("anthropic", {})).toBe(false)
    expect(hasCredentials("anthropic", { ANTHROPIC_API_KEY: "k" })).toBe(true)
    expect(hasCredentials("gateway", { VERCEL_OIDC_TOKEN: "t" })).toBe(true)
    expect(hasCredentials("opencode-go", { OPENCODE_API_KEY: "k" })).toBe(true)
    expect(keyCheck("gateway", {})).toBeNull()
    expect(keyCheck("opencode-go", { OPENCODE_API_KEY: "k" })).toMatchObject({
      url: "https://opencode.ai/inference/go/v1/models",
      headers: { authorization: "Bearer k" },
    })
  })

  it("take the Anthropic key when it works, checked with the free call once", async () => {
    const env = { ANTHROPIC_API_KEY: "k", AI_GATEWAY_API_KEY: "g" }
    const fetcher = answering(200)
    expect(await resolveProvider(env, fetcher, 0)).toEqual({
      provider: "anthropic",
      skipped: [],
    })
    await resolveProvider(env, fetcher, 1000)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0]![0]).toBe(
      "https://api.anthropic.com/v1/models?limit=1"
    )
  })

  it("fall back past a missing or refused key, and say why", async () => {
    expect(
      await resolveProvider({ AI_GATEWAY_API_KEY: "g" }, answering(200), 0)
    ).toEqual({
      provider: "gateway",
      skipped: [{ provider: "anthropic", reason: "missing" }],
    })
    resetKeyChecks()
    expect(
      await resolveProvider(
        { ANTHROPIC_API_KEY: "bad", OPENCODE_API_KEY: "o" },
        vi.fn(async (url: string) => ({
          status: url.includes("anthropic") ? 401 : 200,
        })),
        0
      )
    ).toEqual({
      provider: "opencode-go",
      skipped: [
        { provider: "anthropic", reason: "refused" },
        { provider: "gateway", reason: "missing" },
      ],
    })
  })

  it("keep a provider that cannot be reached, and look again after a while", async () => {
    const env = { ANTHROPIC_API_KEY: "k" }
    const down = vi.fn(async () => {
      throw new Error("offline")
    })
    expect((await resolveProvider(env, down, 0)).provider).toBe("anthropic")
    markRefused("anthropic", 0)
    expect((await resolveProvider(env, answering(200), 1)).provider).toBe(null)
    expect(
      (await resolveProvider(env, answering(200), CHECK_TTL_MS + 1)).provider
    ).toBe("anthropic")
  })
})

describe("the model on each provider", () => {
  it("writes Anthropic's ids its own way", () => {
    expect(anthropicModelId("anthropic/claude-sonnet-5.5")).toBe(
      "claude-sonnet-5-5"
    )
  })

  it("is the Gateway id, Anthropic's model, or OpenCode Go's with its context window", async () => {
    expect(await modelOn("gateway", "anthropic/claude-opus-5.5", {})).toBe(
      "anthropic/claude-opus-5.5"
    )
    const direct = await modelOn("anthropic", "anthropic/claude-haiku-5.5", {
      ANTHROPIC_API_KEY: "k",
    })
    expect(direct).toMatchObject({
      model: { provider: "anthropic.messages", modelId: "claude-haiku-5-5" },
    })
    const go = await modelOn(
      "opencode-go",
      "anthropic/claude-sonnet-5.5",
      { OPENCODE_API_KEY: "o" },
      "s1"
    )
    expect(go).toMatchObject({
      model: { modelId: "kimi-k3" },
      modelContextWindowTokens: OPENCODE_GO_DEFAULT_CONTEXT,
    })
    expect(
      await modelOn("opencode-go", "anthropic/claude-sonnet-5.5", {
        OPENCODE_API_KEY: "o",
        OPENCODE_GO_MODEL: "glm-5.4",
        OPENCODE_GO_CONTEXT_TOKENS: "200000",
      })
    ).toMatchObject({
      model: { modelId: "glm-5.4" },
      modelContextWindowTokens: 200_000,
    })
  })
})

describe("modelFor", () => {
  it("runs a workspace's job on its own Anthropic key when it sent the job there", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test")
    db.getModelRouting.mockResolvedValue({ chat: "anthropic" })
    db.listProviderKeys.mockResolvedValue([
      { provider: "anthropic", status: "working" },
    ])
    db.readProviderKey.mockResolvedValue("workspace-key")
    const choice = await modelFor(
      ctxFor("alpha"),
      "chat",
      "anthropic/claude-sonnet-5.5"
    )
    expect(choice).toMatchObject({
      model: { provider: "anthropic.messages", modelId: "claude-sonnet-5-5" },
    })
    expect(db.readProviderKey).toHaveBeenCalledWith(
      {},
      "test-secret",
      "alpha",
      "anthropic"
    )
  })

  it("stays on the deployment's providers when the workspace key is not working, and reports what it skipped", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test")
    vi.stubEnv("AI_GATEWAY_API_KEY", "g")
    db.getModelRouting.mockResolvedValue({ chat: "anthropic" })
    db.listProviderKeys.mockResolvedValue([
      { provider: "anthropic", status: "rejected" },
    ])
    expect(
      await modelFor(ctxFor("alpha"), "chat", "anthropic/claude-sonnet-5.5")
    ).toBe("anthropic/claude-sonnet-5.5")
    expect(db.readProviderKey).not.toHaveBeenCalled()
    expect(db.saveModelProviderStatus).toHaveBeenCalledWith(
      {},
      {
        provider: "gateway",
        skipped: [{ provider: "anthropic", reason: "missing" }],
      }
    )
    // The same status is not written again on the next call.
    await modelFor(ctxFor("alpha"), "chat", "anthropic/claude-sonnet-5.5")
    expect(db.saveModelProviderStatus).toHaveBeenCalledTimes(1)
  })
})

describe("the check before the first chat (B11)", () => {
  it("keeps that no provider can answer, so the new chat says so", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test")
    expect(await checkProviders()).toEqual({
      provider: null,
      skipped: expect.any(Array),
    })
    expect(db.saveModelProviderStatus).toHaveBeenCalledWith(
      {},
      {
        provider: null,
        skipped: [
          { provider: "anthropic", reason: "missing" },
          { provider: "gateway", reason: "missing" },
          { provider: "opencode-go", reason: "missing" },
        ],
      }
    )
  })

  it("keeps the provider that answers once a key is set", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test")
    vi.stubEnv("AI_GATEWAY_API_KEY", "g")
    expect((await checkProviders()).provider).toBe("gateway")
    expect(db.saveModelProviderStatus).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ provider: "gateway" })
    )
  })
})
