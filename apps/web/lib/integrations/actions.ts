"use server"

import {
  getDb,
  isIntegrationService,
  readIntegrationTokens,
  removeIntegration,
  setIntegrationStatus,
  updateIntegrationTokens,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { clientOf, freshTokens, SERVICES } from "@/lib/integrations/services"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

export type TestResult =
  | { ok: true; outcome: "passed"; account: string }
  | { ok: true; outcome: "rejected" | "unreachable" }
  | { ok: false; error: string }

/**
 * G2: asks the service who the connection is, with its tokens (refreshed first when they ran out). Passed: the row is
 * checked now. Rejected: the row needs attention until the person reconnects. Not reached: nothing changes.
 */
export async function testIntegration(service: string): Promise<TestResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const secret = serverSecret()
  if (!isIntegrationService(service) || !secret)
    return { ok: false, error: "generic" }
  const db = getDb()
  const { organizationId, userId } = tenant
  let tokens
  try {
    tokens = await readIntegrationTokens(
      db,
      secret,
      organizationId,
      userId,
      service
    )
  } catch {
    tokens = null
  }
  if (!tokens) return { ok: false, error: "generic" }
  const fresh = await freshTokens(service, tokens)
  let outcome: TestResult
  if (fresh === null) outcome = { ok: true, outcome: "unreachable" }
  else if (fresh === "rejected") outcome = { ok: true, outcome: "rejected" }
  else {
    if (fresh !== tokens)
      await updateIntegrationTokens(
        db,
        secret,
        organizationId,
        userId,
        service,
        fresh
      )
    const check = await SERVICES[service].whoami(fresh.access)
    outcome =
      check.outcome === "passed"
        ? { ok: true, outcome: "passed", account: check.account }
        : { ok: true, outcome: check.outcome }
  }
  if (outcome.ok && outcome.outcome !== "unreachable")
    await setIntegrationStatus(
      db,
      organizationId,
      userId,
      service,
      outcome.outcome === "passed" ? "connected" : "attention"
    )
  revalidatePath("/settings/integrations", "page")
  return outcome
}

export type DisconnectResult =
  { ok: true; paused: number } | { ok: false; error: string }

/** G2: forgets a connection, pauses the schedules that used it, and asks the service to drop the tokens. */
export async function disconnectIntegration(
  service: string
): Promise<DisconnectResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const secret = serverSecret()
  if (!isIntegrationService(service) || !secret)
    return { ok: false, error: "generic" }
  const removed = await removeIntegration(
    getDb(),
    secret,
    tenant.organizationId,
    tenant.userId,
    service
  ).catch(() => undefined)
  if (removed === undefined) return { ok: false, error: "generic" }
  const client = clientOf(service)
  if (removed?.tokens && client)
    await SERVICES[service].revoke?.(removed.tokens, client).catch(() => {})
  revalidatePath("/settings/integrations", "page")
  if (removed && removed.paused > 0) revalidatePath("/schedules", "page")
  return { ok: true, paused: removed?.paused ?? 0 }
}
