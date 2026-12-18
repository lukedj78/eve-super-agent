import "server-only"

import {
  getDb,
  getModelProviderStatus,
  getModelRouting,
  listProviderKeys,
  MODEL_JOBS,
  MODEL_PROVIDER_NAMES,
  MODEL_PROVIDERS,
  providerCheckOutcome,
  providerCheckRequest,
  readProviderKey,
  setProviderStatus,
  type ModelProvider,
} from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type {
  DeploymentStatus,
  Provider,
  Routing,
} from "@/components/screens/admin/h3-providers"
import { isManager } from "@/lib/admin/audit"
import { personTimeZone } from "@/lib/schedules/data"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// Model providers (H3): the workspace's keys as the page shows them (never the key itself), the routing, and the check
// that asks a provider for its list of models with the key, which is free and runs no model.

export type ProvidersPage = {
  providers: Provider[]
  routing: Routing[]
  /** How Eve's own models were last reached; null before the agent's first answer. */
  deployment: DeploymentStatus | null
  /** The providers without a key yet: what Add offers. */
  addable: { id: string; name: string }[]
}

/** H3, for owners and admins; null for a member: the page is not theirs. */
export async function getProvidersPage(
  now: Date = new Date()
): Promise<ProvidersPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [keys, routing, deployment, timeZone, format] = await Promise.all([
    listProviderKeys(db, tenant.organizationId),
    getModelRouting(db, tenant.organizationId),
    getModelProviderStatus(db),
    personTimeZone(tenant.userId),
    getFormatter(),
  ])
  const day = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
  const providers = keys.map((key): Provider => ({
    id: key.provider,
    name: MODEL_PROVIDER_NAMES[key.provider],
    key: "saved",
    savedBy: key.savedByName,
    savedOn: day(key.savedAt),
    status: key.status,
    usedFor: (["chat", "browser", "code"] as const).filter(
      (job) => routing[job] === key.provider && key.status === "working"
    ),
    lastCheck: key.checkedAt
      ? format.relativeTime(key.checkedAt, now)
      : undefined,
  }))
  return {
    providers,
    routing: MODEL_JOBS.map((job): Routing => ({
      job,
      provider: routing[job] ?? "default",
    })),
    deployment: deployment && {
      provider: deployment.provider,
      skipped: deployment.skipped,
    },
    addable: MODEL_PROVIDERS.filter(
      (id) => !keys.some((key) => key.provider === id)
    ).map((id) => ({ id, name: MODEL_PROVIDER_NAMES[id] })),
  }
}

/**
 * Asks the provider for its models with the workspace's key and records the answer: `working`, `rejected` (the
 * provider refused the key), or `unreachable` (no answer; the status stays as it was).
 */
export async function checkProviderKey(
  organizationId: string,
  provider: ModelProvider
): Promise<"working" | "rejected" | "unreachable"> {
  const secret = serverSecret()
  if (!secret) return "unreachable"
  const db = getDb()
  const key = await readProviderKey(db, secret, organizationId, provider)
  if (!key) return "unreachable"
  const request = providerCheckRequest(provider, key)
  let status: number
  try {
    const response = await fetch(request.url, {
      headers: request.headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    })
    status = response.status
  } catch {
    return "unreachable"
  }
  const outcome = providerCheckOutcome(provider, status)
  if (outcome !== "unreachable")
    await setProviderStatus(db, organizationId, provider, outcome)
  return outcome
}
