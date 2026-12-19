import type { ModelJob, TenantModel } from "@eve-super-agent/db"
import type { LanguageModel } from "ai"
import type { DynamicModelContext } from "eve/models"

import { tenantCaller } from "./tenant"

// How Eve reaches its models (US-6, T-21). The deployment's providers, in order: Anthropic with the server's own key
// when one is set, else the Vercel AI Gateway, else OpenCode Go when its key is set (EVE_MODEL_PROVIDERS changes the
// order or leaves one out). A provider whose key is missing is skipped; one whose key the provider refuses is skipped
// too, found with the provider's free list-of-models call, never a model call. A workspace that saved its own Anthropic
// key and sent the job to it (H3) runs on that key. Whatever was skipped, and why, is kept for the notice the
// Model providers page shows (T-22). Keys come only from the environment or the workspace's sealed keys: they are never
// logged, returned or put in a message.

export const DEPLOYMENT_PROVIDERS = [
  "anthropic",
  "gateway",
  "opencode-go",
] as const
export type DeploymentProvider = (typeof DEPLOYMENT_PROVIDERS)[number]

/** Why a provider was passed over: no key on the server, or the provider refused the key. */
export type SkipReason = "missing" | "refused"
export type Skipped = { provider: DeploymentProvider; reason: SkipReason }

export type Env = Readonly<Record<string, string | undefined>>
type Fetch = (url: string, init: RequestInit) => Promise<{ status: number }>

/** OpenCode Go (verified in its docs, December 2026): OpenAI-compatible API under this base, Bearer key. */
export const OPENCODE_GO_BASE_URL = "https://opencode.ai/inference/go/v1"
export const OPENCODE_GO_DEFAULT_MODEL = "kimi-k3"
/** Its models are not in the AI Gateway's catalog, so eve needs their context window to know when to compact. */
export const OPENCODE_GO_DEFAULT_CONTEXT = 128_000
/** OpenCode asks every client to name itself rather than send a generic SDK's user agent. */
const USER_AGENT = "eve-super-agent/1.0"

/** How long a key check stands before it is made again. */
export const CHECK_TTL_MS = 10 * 60_000

/** The providers this deployment may use, in the order it tries them. */
export function providerOrder(env: Env = process.env): DeploymentProvider[] {
  const asked = env.EVE_MODEL_PROVIDERS?.split(",")
    .map((p) => p.trim())
    .filter((p): p is DeploymentProvider =>
      (DEPLOYMENT_PROVIDERS as readonly string[]).includes(p)
    )
  return asked && asked.length > 0
    ? [...new Set(asked)]
    : [...DEPLOYMENT_PROVIDERS]
}

/** Whether the server holds what a provider needs: a key, or Vercel's own credential for the Gateway. */
export function hasCredentials(
  provider: DeploymentProvider,
  env: Env = process.env
): boolean {
  switch (provider) {
    case "anthropic":
      return Boolean(env.ANTHROPIC_API_KEY)
    case "gateway":
      return Boolean(env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN)
    case "opencode-go":
      return Boolean(env.OPENCODE_API_KEY)
  }
}

/** The free call that says whether a key works; null for the Gateway, whose credential Vercel gives the deployment. */
export function keyCheck(
  provider: DeploymentProvider,
  env: Env = process.env
): { url: string; headers: Record<string, string> } | null {
  switch (provider) {
    case "anthropic":
      return {
        url: "https://api.anthropic.com/v1/models?limit=1",
        headers: {
          "x-api-key": env.ANTHROPIC_API_KEY ?? "",
          "anthropic-version": "2023-06-01",
        },
      }
    case "opencode-go":
      return {
        url: `${env.OPENCODE_GO_BASE_URL || OPENCODE_GO_BASE_URL}/models`,
        headers: {
          authorization: `Bearer ${env.OPENCODE_API_KEY ?? ""}`,
          "user-agent": USER_AGENT,
        },
      }
    case "gateway":
      return null
  }
}

/** Key checks of this process, by provider: whether the key was refused, and when that was found. */
const checks = new Map<DeploymentProvider, { refused: boolean; at: number }>()

/** Forget every check (a key changed, or a test). */
export function resetKeyChecks() {
  checks.clear()
}

/** Marks a provider's key refused, as when a model call answered 401 or 403. */
export function markRefused(provider: DeploymentProvider, now = Date.now()) {
  checks.set(provider, { refused: true, at: now })
}

/**
 * Whether the provider refused the key. Only a 401 or 403 counts: a provider that cannot be reached, or answers
 * anything else, keeps its place, so a passing outage never moves every workspace to another provider.
 */
async function refused(
  provider: DeploymentProvider,
  env: Env,
  fetcher: Fetch,
  now: number
): Promise<boolean> {
  const known = checks.get(provider)
  if (known && now - known.at < CHECK_TTL_MS) return known.refused
  const check = keyCheck(provider, env)
  if (!check) return false
  let result: boolean
  try {
    const response = await fetcher(check.url, {
      headers: check.headers,
      signal: AbortSignal.timeout(5_000),
    })
    result = response.status === 401 || response.status === 403
  } catch {
    result = false
  }
  checks.set(provider, { refused: result, at: now })
  return result
}

export type Resolution = {
  provider: DeploymentProvider | null
  skipped: Skipped[]
}

/**
 * The first provider of the deployment that can answer, and the ones passed over before it. Null when none can: the
 * turn then fails with the provider's own error, and the Model providers page says what is missing.
 */
export async function resolveProvider(
  env: Env = process.env,
  fetcher: Fetch = fetch,
  now = Date.now()
): Promise<Resolution> {
  const skipped: Skipped[] = []
  for (const provider of providerOrder(env)) {
    if (!hasCredentials(provider, env)) {
      skipped.push({ provider, reason: "missing" })
      continue
    }
    if (await refused(provider, env, fetcher, now)) {
      skipped.push({ provider, reason: "refused" })
      continue
    }
    return { provider, skipped }
  }
  return { provider: null, skipped }
}

/** An Anthropic model id as the Gateway writes it, as Anthropic's own API does: `claude-sonnet-5.5` → `claude-sonnet-5-5`. */
export function anthropicModelId(model: string): string {
  return model.replace(/^anthropic\//, "").replace(/\./g, "-")
}

/** What a model call runs on: a Gateway model id, or a provider's model with the settings eve needs for it. */
export type ModelChoice =
  | string
  | {
      model: Exclude<LanguageModel, string>
      modelContextWindowTokens?: number
    }

/** The model of one provider, for the workspace's chosen model. */
export async function modelOn(
  provider: DeploymentProvider,
  model: TenantModel,
  env: Env = process.env,
  sessionId = ""
): Promise<ModelChoice> {
  switch (provider) {
    case "gateway":
      return model
    case "anthropic": {
      const { createAnthropic } = await import("@ai-sdk/anthropic")
      return {
        model: createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(
          anthropicModelId(model)
        ),
      }
    }
    case "opencode-go": {
      const { createOpenAICompatible } =
        await import("@ai-sdk/openai-compatible")
      const context = Number(env.OPENCODE_GO_CONTEXT_TOKENS)
      return {
        model: createOpenAICompatible({
          name: "opencode-go",
          baseURL: env.OPENCODE_GO_BASE_URL || OPENCODE_GO_BASE_URL,
          apiKey: env.OPENCODE_API_KEY,
          // OpenCode Go asks for the client's own name and one stable id per conversation.
          headers: {
            "user-agent": USER_AGENT,
            ...(sessionId ? { "x-opencode-session": sessionId } : {}),
          },
        })(env.OPENCODE_GO_MODEL || OPENCODE_GO_DEFAULT_MODEL),
        modelContextWindowTokens:
          Number.isInteger(context) && context > 0
            ? context
            : OPENCODE_GO_DEFAULT_CONTEXT,
      }
    }
  }
}

/**
 * The workspace's own key for a job, when it sent that job to a provider whose key works (H3). Only Anthropic for now:
 * the workspace chooses among Anthropic's models, so a job sent to another provider has no model of that provider to
 * run and stays on the deployment's providers.
 */
async function workspaceKey(
  tenantId: string,
  job: ModelJob
): Promise<string | null> {
  const secret = process.env.EVE_SECRETS_KEY || process.env.BETTER_AUTH_SECRET
  if (!secret || !process.env.DATABASE_URL) return null
  const { getDb, getModelRouting, listProviderKeys, readProviderKey } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const routing = await getModelRouting(db, tenantId)
  const provider = routing[job] ?? (job === "chat" ? undefined : routing.chat)
  if (provider !== "anthropic") return null
  const keys = await listProviderKeys(db, tenantId)
  if (keys.find((k) => k.provider === "anthropic")?.status !== "working")
    return null
  return readProviderKey(db, secret, tenantId, "anthropic")
}

/** Keeps what was passed over for the deployment's notice (T-22); a store that cannot be written never fails a turn. */
async function report(resolution: Resolution) {
  if (!process.env.DATABASE_URL) return
  const { getDb, saveModelProviderStatus } = await import("@eve-super-agent/db")
  await saveModelProviderStatus(getDb(), {
    provider: resolution.provider,
    skipped: resolution.skipped,
  }).catch((error: unknown) =>
    console.error(
      "[models] could not keep the provider status:",
      error instanceof Error ? error.message : error
    )
  )
}

let lastReported = ""

/**
 * Checks the deployment's providers outside a turn and keeps the result (B11): the new chat warns that no AI provider
 * is set up before anyone sends a message into a chat that cannot answer. Only free key checks, never a model call.
 */
export async function checkProviders(): Promise<Resolution> {
  const resolution = await resolveProvider()
  lastReported = JSON.stringify(resolution)
  await report(resolution)
  return resolution
}

/**
 * The model for one job of this turn: the workspace's own Anthropic key when the job is routed to it, else the
 * deployment's first provider that can answer. Read once per turn (`ctx.memo`); the key itself never enters the memo.
 */
export async function modelFor(
  ctx: DynamicModelContext,
  job: ModelJob,
  model: TenantModel
): Promise<ModelChoice> {
  const caller = tenantCaller(ctx)
  if (caller) {
    const own = await ctx.memo(
      ["own-key", caller.tenantId, job, ctx.turn?.id ?? null],
      async () => Boolean(await workspaceKey(caller.tenantId, job))
    )
    if (own) {
      const key = await workspaceKey(caller.tenantId, job)
      if (key) {
        const { createAnthropic } = await import("@ai-sdk/anthropic")
        return {
          model: createAnthropic({ apiKey: key })(anthropicModelId(model)),
        }
      }
    }
  }
  const resolution = await resolveProvider()
  const signature = JSON.stringify(resolution)
  if (signature !== lastReported) {
    lastReported = signature
    await report(resolution)
  }
  // With no provider at all, the Gateway id still goes out: the turn fails with the Gateway's own words.
  return modelOn(
    resolution.provider ?? "gateway",
    model,
    process.env,
    ctx.session.id
  )
}
