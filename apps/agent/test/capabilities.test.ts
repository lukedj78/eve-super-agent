import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The modules (T-19, T-20): off unless the product ships them and the workspace turned them on, their tools always
// under the approval policy, every manifest valid with its evals, and the harness that hands those evals to `eve eval`.

const getEnabledModules = vi.fn()
vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
  getEnabledModules,
}))

const { CAPABILITIES, defineCapability } =
  await import("@eve-super-agent/capabilities")
const { EVAL_TARGETS, OPTIONAL_MODULES } = await import("@eve-super-agent/db")
const { capabilityTools, devModules, moduleOn, modulesOn } =
  await import("../agent/lib/capabilities")
const { defineTool } = await import("eve/tools")
const { z } = await import("zod")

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

const probe = defineCapability({
  id: "browser",
  instructions: "Probe.",
  evalTarget: 90,
  tools: {
    browser_open: {
      action: "browser",
      prompt: (input) => `Open ${String(input.url)}?`,
      definition: defineTool({
        description: "Open a page.",
        inputSchema: z.object({ url: z.string() }),
        execute: ({ url }) => ({ url }),
      }),
    },
  },
})

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test")
  vi.stubEnv("EVE_DEV_MODULES", "")
  getEnabledModules.mockResolvedValue([])
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("which modules are on", () => {
  it("is none by default, for a workspace that chose nothing", async () => {
    expect(await modulesOn(ctxFor("alpha"))).toEqual([])
    expect(getEnabledModules).toHaveBeenCalledWith({}, "alpha")
    expect(await capabilityTools(ctxFor("alpha"), [probe])).toBeNull()
  })

  it("follows the workspace's switches (H2), only for modules the product ships", async () => {
    getEnabledModules.mockResolvedValue(["code", "browser"])
    expect(await modulesOn(ctxFor("alpha"))).toEqual(["code", "browser"])
    expect(await moduleOn(ctxFor("alpha"), "browser")).toBe(true)
    expect(await moduleOn(ctxFor("alpha"), "voice")).toBe(false)
  })

  it("is none for a workspace without a database, and never takes the stand-in's switch", async () => {
    vi.stubEnv("EVE_DEV_MODULES", "all")
    vi.stubEnv("DATABASE_URL", "")
    expect(await modulesOn(ctxFor("alpha"))).toEqual([])
    expect(getEnabledModules).not.toHaveBeenCalled()
  })

  it("lets EVE_DEV_MODULES turn modules on for the local stand-in only", async () => {
    expect(await modulesOn(ctxFor())).toEqual([])
    vi.stubEnv("EVE_DEV_MODULES", "voice, browser, nope")
    expect(await modulesOn(ctxFor())).toEqual(["browser", "voice"])
    expect(devModules("all")).toEqual(CAPABILITIES.map((c) => c.id))
  })
})

describe("a module's tools", () => {
  it("are offered only while the module is on, each under the approval policy", async () => {
    getEnabledModules.mockResolvedValue(["browser"])
    const tools = await capabilityTools(ctxFor("alpha"), [probe])
    expect(Object.keys(tools ?? {})).toEqual(["browser_open"])
    const approval = (tools!.browser_open as { approval?: unknown })
      .approval as {
      request: unknown
      response: unknown
      prompt: (ctx: unknown) => string
    }
    expect(typeof approval.request).toBe("function")
    expect(typeof approval.response).toBe("function")
    expect(
      approval.prompt({
        callId: "c",
        toolName: "browser_open",
        input: { url: "https://example.com" },
      })
    ).toBe("Open https://example.com?")
  })
})

describe("the manifests", () => {
  const root = join(import.meta.dirname, "../../../capabilities")

  it("ship every optional module once, each with its target and its evals", () => {
    expect(CAPABILITIES.map((c) => c.id).sort()).toEqual(
      [...OPTIONAL_MODULES].sort()
    )
    for (const capability of CAPABILITIES) {
      expect(capability.evalTarget, capability.id).toBe(
        EVAL_TARGETS[capability.id]
      )
      const evals = join(root, capability.id, "evals")
      expect(
        readdirSync(evals).filter((f) => f.endsWith(".eval.ts")).length,
        capability.id
      ).toBeGreaterThan(0)
    }
  })

  it("refuse a module, a tool name or an action that does not exist", () => {
    const base = {
      id: "browser",
      instructions: "x",
      evalTarget: 90,
      tools: {},
    } as const
    expect(() => defineCapability({ ...base, id: "mail" as never })).toThrow()
    expect(() => defineCapability({ ...base, evalTarget: 101 })).toThrow()
    expect(() =>
      defineCapability({
        ...base,
        tools: {
          open: {
            action: "browser",
            definition: probe.tools.browser_open.definition,
          },
        },
      })
    ).toThrow(/browser_/)
    expect(() =>
      defineCapability({
        ...base,
        tools: {
          browser_open: {
            action: "click" as never,
            definition: probe.tools.browser_open.definition,
          },
        },
      })
    ).toThrow(/action/)
  })
})

describe("the eval harness (T-20)", () => {
  it("hands each module's evals to eve eval under the module's own folder", () => {
    const script = join(import.meta.dirname, "../scripts/capability-evals.mjs")
    execFileSync(process.execPath, [script], { stdio: "pipe" })
    for (const capability of CAPABILITIES) {
      const twin = join(
        import.meta.dirname,
        "../evals",
        capability.id,
        "quiet-on-greeting.eval.ts"
      )
      expect(existsSync(twin), capability.id).toBe(true)
      expect(readFileSync(twin, "utf8")).toContain(
        `@eve-super-agent/capabilities/${capability.id}/evals/quiet-on-greeting.eval.ts`
      )
    }
  })
})
