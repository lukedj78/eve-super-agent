import { and, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { modelProviderStatus, providerKey } from "./schema/providers.ts"
import { tenantSettings } from "./schema/tenant.ts"
import { openSecret, sealSecret } from "./secrets.ts"

// Model providers (H3): a workspace's own keys and which provider does each job. A key is sealed for its workspace and
// provider (`secrets.ts`); the list never carries it. Checking a key asks the provider for its list of models, which
// costs nothing and runs no model. Until a workspace saves a key, Eve uses the product's own models.

export const MODEL_PROVIDERS = [
  "anthropic",
  "openai",
  "google",
  "mistral",
] as const
export type ModelProvider = (typeof MODEL_PROVIDERS)[number]

export const MODEL_PROVIDER_NAMES: Record<ModelProvider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  mistral: "Mistral",
}

/** The jobs a provider can be chosen for; `fallback` is where a failed job is retried. */
export const MODEL_JOBS = ["chat", "browser", "code", "fallback"] as const
export type ModelJob = (typeof MODEL_JOBS)[number]

export const PROVIDER_KEY_MAX = 512

export const isModelProvider = (value: unknown): value is ModelProvider =>
  typeof value === "string" &&
  (MODEL_PROVIDERS as readonly string[]).includes(value)
export const isModelJob = (value: unknown): value is ModelJob =>
  typeof value === "string" && (MODEL_JOBS as readonly string[]).includes(value)

const PURPOSE = "provider-key"
const scopeOf = (organizationId: string, provider: ModelProvider) =>
  `${organizationId}:provider:${provider}`

export type ProviderKeyRecord = {
  provider: ModelProvider
  status: "working" | "rejected" | "unchecked"
  checkedAt: Date | null
  savedByName: string
  savedAt: Date
}

/** The workspace's saved keys, without the keys. */
export async function listProviderKeys(
  db: Db,
  organizationId: string
): Promise<ProviderKeyRecord[]> {
  const rows = await db
    .select({
      provider: providerKey.provider,
      status: providerKey.status,
      checkedAt: providerKey.checkedAt,
      savedByName: providerKey.savedByName,
      savedAt: providerKey.savedAt,
    })
    .from(providerKey)
    .where(eq(providerKey.organizationId, organizationId))
  return rows
    .filter((row): row is ProviderKeyRecord => isModelProvider(row.provider))
    .sort(
      (a, b) =>
        MODEL_PROVIDERS.indexOf(a.provider) -
        MODEL_PROVIDERS.indexOf(b.provider)
    )
}

export class ProviderKeyInputError extends Error {
  readonly code: "empty" | "tooLong" | "provider"
  constructor(code: "empty" | "tooLong" | "provider") {
    super(`Provider key: ${code}`)
    this.code = code
  }
}

/**
 * Seals and saves a provider's key for the workspace (a new one replaces the old) and answers whether one was there
 * before. The key starts unchecked. The caller has checked the person's role.
 */
export async function saveProviderKey(
  db: Db,
  serverSecret: string,
  organizationId: string,
  savedBy: { id: string; name: string },
  provider: ModelProvider,
  key: string
): Promise<boolean> {
  if (!isModelProvider(provider)) throw new ProviderKeyInputError("provider")
  const value = key.trim()
  if (!value) throw new ProviderKeyInputError("empty")
  if (value.length > PROVIDER_KEY_MAX || /\s/.test(value))
    throw new ProviderKeyInputError("tooLong")
  const sealed = sealSecret(
    serverSecret,
    PURPOSE,
    scopeOf(organizationId, provider),
    value
  )
  const values = {
    sealed,
    status: "unchecked" as const,
    checkedAt: null,
    savedById: savedBy.id,
    savedByName: savedBy.name,
    savedAt: new Date(),
  }
  const before = await db
    .select({ provider: providerKey.provider })
    .from(providerKey)
    .where(
      and(
        eq(providerKey.organizationId, organizationId),
        eq(providerKey.provider, provider)
      )
    )
    .limit(1)
  await db
    .insert(providerKey)
    .values({ organizationId, provider, ...values })
    .onConflictDoUpdate({
      target: [providerKey.organizationId, providerKey.provider],
      set: values,
    })
  return before.length > 0
}

/** The plain key, for the check and for the agent's model calls; null when none is saved. Never sent to a page. */
export async function readProviderKey(
  db: Db,
  serverSecret: string,
  organizationId: string,
  provider: ModelProvider
): Promise<string | null> {
  const [row] = await db
    .select({ sealed: providerKey.sealed })
    .from(providerKey)
    .where(
      and(
        eq(providerKey.organizationId, organizationId),
        eq(providerKey.provider, provider)
      )
    )
    .limit(1)
  if (!row) return null
  return openSecret(
    serverSecret,
    PURPOSE,
    scopeOf(organizationId, provider),
    row.sealed
  )
}

/** Records a check's outcome. Only a working key is used: a job sent to a rejected one goes to the fallback. */
export async function setProviderStatus(
  db: Db,
  organizationId: string,
  provider: ModelProvider,
  status: "working" | "rejected"
): Promise<void> {
  await db
    .update(providerKey)
    .set({ status, checkedAt: new Date() })
    .where(
      and(
        eq(providerKey.organizationId, organizationId),
        eq(providerKey.provider, provider)
      )
    )
}

/** Deletes a provider's key and every route to it; answers whether there was one. */
export async function removeProviderKey(
  db: Db,
  organizationId: string,
  provider: ModelProvider
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(providerKey)
      .where(
        and(
          eq(providerKey.organizationId, organizationId),
          eq(providerKey.provider, provider)
        )
      )
      .returning({ provider: providerKey.provider })
    const [row] = await tx
      .select({ modelRouting: tenantSettings.modelRouting })
      .from(tenantSettings)
      .where(eq(tenantSettings.organizationId, organizationId))
      .for("update")
      .limit(1)
    if (row) {
      const modelRouting = Object.fromEntries(
        Object.entries(row.modelRouting).filter(([, p]) => p !== provider)
      )
      await tx
        .update(tenantSettings)
        .set({ modelRouting })
        .where(eq(tenantSettings.organizationId, organizationId))
    }
    return removed.length > 0
  })
}

/** Which provider does each job; a job not listed uses the product's default. */
export async function getModelRouting(
  db: Db,
  organizationId: string
): Promise<Partial<Record<ModelJob, ModelProvider>>> {
  const [row] = await db
    .select({ modelRouting: tenantSettings.modelRouting })
    .from(tenantSettings)
    .where(eq(tenantSettings.organizationId, organizationId))
    .limit(1)
  const routing: Partial<Record<ModelJob, ModelProvider>> = {}
  for (const [job, provider] of Object.entries(row?.modelRouting ?? {}))
    if (isModelJob(job) && isModelProvider(provider)) routing[job] = provider
  return routing
}

/**
 * Sends a job to a provider whose key works (or back to the product's default with null) and answers the provider it
 * had before. The caller has checked the person's role.
 */
export async function setModelRoute(
  db: Db,
  organizationId: string,
  updatedBy: string,
  job: ModelJob,
  provider: ModelProvider | null
): Promise<ModelProvider | null> {
  if (!isModelJob(job)) throw new Error(`Unknown job: ${String(job)}`)
  if (provider !== null) {
    if (!isModelProvider(provider))
      throw new Error(`Unknown provider: ${String(provider)}`)
    const [key] = await db
      .select({ status: providerKey.status })
      .from(providerKey)
      .where(
        and(
          eq(providerKey.organizationId, organizationId),
          eq(providerKey.provider, provider)
        )
      )
      .limit(1)
    if (key?.status !== "working")
      throw new Error("Only a provider whose key works can be chosen")
  }
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ modelRouting: tenantSettings.modelRouting })
      .from(tenantSettings)
      .where(eq(tenantSettings.organizationId, organizationId))
      .for("update")
      .limit(1)
    const current = { ...(row?.modelRouting ?? {}) }
    const before = isModelProvider(current[job]) ? current[job] : null
    if (provider) current[job] = provider
    else delete current[job]
    await tx
      .insert(tenantSettings)
      .values({ organizationId, modelRouting: current, updatedBy })
      .onConflictDoUpdate({
        target: tenantSettings.organizationId,
        set: { modelRouting: current, updatedBy },
      })
    return before
  })
}

/** How to ask a provider for its models with a key: free, and no model runs. */
export function providerCheckRequest(
  provider: ModelProvider,
  key: string
): { url: string; headers: Record<string, string> } {
  switch (provider) {
    case "anthropic":
      return {
        url: "https://api.anthropic.com/v1/models?limit=1",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      }
    case "openai":
      return {
        url: "https://api.openai.com/v1/models",
        headers: { authorization: `Bearer ${key}` },
      }
    case "google":
      return {
        url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
        headers: { "x-goog-api-key": key },
      }
    case "mistral":
      return {
        url: "https://api.mistral.ai/v1/models",
        headers: { authorization: `Bearer ${key}` },
      }
  }
}

/**
 * What a provider's answer to the check says about the key: `working`, `rejected` (refused: 401 or 403, and the 400
 * Google gives for a key that is not valid), or `unreachable` for anything else, which leaves the status as it was.
 */
export function providerCheckOutcome(
  provider: ModelProvider,
  status: number
): "working" | "rejected" | "unreachable" {
  if (status >= 200 && status < 300) return "working"
  if (status === 401 || status === 403) return "rejected"
  if (provider === "google" && status === 400) return "rejected"
  return "unreachable"
}

/** The deployment's own providers (T-21): Anthropic with the server's key, the Vercel AI Gateway, OpenCode Go. */
export const DEPLOYMENT_MODEL_PROVIDERS = [
  "anthropic",
  "gateway",
  "opencode-go",
] as const
export type DeploymentModelProvider =
  (typeof DEPLOYMENT_MODEL_PROVIDERS)[number]
export type ProviderSkipReason = "missing" | "refused"

export type ModelProviderStatus = {
  /** The provider the agent answers through; null when none can. */
  provider: DeploymentModelProvider | null
  /** The providers passed over before it, in order, and why. */
  skipped: { provider: DeploymentModelProvider; reason: ProviderSkipReason }[]
  updatedAt: Date
}

const isDeploymentProvider = (
  value: unknown
): value is DeploymentModelProvider =>
  typeof value === "string" &&
  (DEPLOYMENT_MODEL_PROVIDERS as readonly string[]).includes(value)

/** Keeps how the agent reaches its models now. Names and reasons only. */
export async function saveModelProviderStatus(
  db: Db,
  status: Omit<ModelProviderStatus, "updatedAt">
): Promise<void> {
  const skipped = status.skipped
    .filter(
      (s) =>
        isDeploymentProvider(s.provider) &&
        (s.reason === "missing" || s.reason === "refused")
    )
    .map((s) => ({ provider: s.provider, reason: s.reason }))
  const provider = isDeploymentProvider(status.provider)
    ? status.provider
    : null
  await db
    .insert(modelProviderStatus)
    .values({ id: "deployment", provider, skipped, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: modelProviderStatus.id,
      set: { provider, skipped, updatedAt: new Date() },
    })
}

/** How the agent last reached its models, or null before its first answer. */
export async function getModelProviderStatus(
  db: Db
): Promise<ModelProviderStatus | null> {
  const [row] = await db
    .select()
    .from(modelProviderStatus)
    .where(eq(modelProviderStatus.id, "deployment"))
    .limit(1)
  if (!row) return null
  return {
    provider: isDeploymentProvider(row.provider) ? row.provider : null,
    skipped: row.skipped.flatMap((s) =>
      isDeploymentProvider(s.provider) &&
      (s.reason === "missing" || s.reason === "refused")
        ? [{ provider: s.provider, reason: s.reason as ProviderSkipReason }]
        : []
    ),
    updatedAt: row.updatedAt,
  }
}
