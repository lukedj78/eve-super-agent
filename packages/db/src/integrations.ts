import { and, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { integration } from "./schema/integrations.ts"
import { schedule } from "./schema/schedules.ts"
import { openSecret, sealSecret, type SealedSecret } from "./secrets.ts"

// Integrations (G2): the services a person connected for Eve, per person and workspace. The tokens are sealed for the
// workspace, the person and the service, so a sealed value opens only where it was saved. Nothing here calls a service:
// the app's OAuth routes get the tokens and the tests use them.

export const INTEGRATION_SERVICES = [
  "gmail",
  "calendar",
  "contacts",
  "github",
  "slack",
  "linear",
  "notion",
] as const
export type IntegrationService = (typeof INTEGRATION_SERVICES)[number]

export const isIntegrationService = (
  value: unknown
): value is IntegrationService =>
  INTEGRATION_SERVICES.includes(value as IntegrationService)

/** What a connection holds: the service's tokens and when the access one runs out (ms since epoch). */
export type IntegrationTokens = {
  access: string
  refresh?: string
  expiresAt?: number
}

export type IntegrationRecord = {
  service: IntegrationService
  account: string
  status: "connected" | "attention"
  checkedAt: Date | null
  connectedAt: Date
}

const PURPOSE = "integration-tokens"
const scopeOf = (org: string, user: string, service: string) =>
  `${org}:${user}:integration:${service}`

/** The person's connections in the workspace, without the tokens. */
export async function listIntegrations(
  db: Db,
  organizationId: string,
  userId: string
): Promise<IntegrationRecord[]> {
  const rows = await db
    .select({
      service: integration.service,
      account: integration.account,
      status: integration.status,
      checkedAt: integration.checkedAt,
      connectedAt: integration.connectedAt,
    })
    .from(integration)
    .where(
      and(
        eq(integration.organizationId, organizationId),
        eq(integration.userId, userId)
      )
    )
  return rows.filter((row): row is IntegrationRecord =>
    isIntegrationService(row.service)
  )
}

/** Saves a connection (or a reconnection): the tokens sealed, the account, connected and checked now. */
export async function saveIntegration(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  service: IntegrationService,
  input: { account: string; tokens: IntegrationTokens }
): Promise<void> {
  const sealed = sealSecret(
    serverSecret,
    PURPOSE,
    scopeOf(organizationId, userId, service),
    JSON.stringify(input.tokens)
  )
  const now = new Date()
  const values = {
    account: input.account.slice(0, 200),
    sealed,
    status: "connected" as const,
    checkedAt: now,
    connectedAt: now,
  }
  await db
    .insert(integration)
    .values({ organizationId, userId, service, ...values })
    .onConflictDoUpdate({
      target: [
        integration.organizationId,
        integration.userId,
        integration.service,
      ],
      set: values,
    })
}

/** The tokens of one connection, opened for the person in the workspace; null when there is none. */
export async function readIntegrationTokens(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  service: IntegrationService
): Promise<IntegrationTokens | null> {
  const [row] = await db
    .select({ sealed: integration.sealed })
    .from(integration)
    .where(
      and(
        eq(integration.organizationId, organizationId),
        eq(integration.userId, userId),
        eq(integration.service, service)
      )
    )
    .limit(1)
  if (!row) return null
  return JSON.parse(
    openSecret(
      serverSecret,
      PURPOSE,
      scopeOf(organizationId, userId, service),
      row.sealed as SealedSecret
    )
  ) as IntegrationTokens
}

/** Replaces the tokens after a refresh, keeping everything else. */
export async function updateIntegrationTokens(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  service: IntegrationService,
  tokens: IntegrationTokens
): Promise<void> {
  await db
    .update(integration)
    .set({
      sealed: sealSecret(
        serverSecret,
        PURPOSE,
        scopeOf(organizationId, userId, service),
        JSON.stringify(tokens)
      ),
    })
    .where(
      and(
        eq(integration.organizationId, organizationId),
        eq(integration.userId, userId),
        eq(integration.service, service)
      )
    )
}

/** Records how the last use went: `connected` (and when) or `attention` (the service refused the tokens). */
export async function setIntegrationStatus(
  db: Db,
  organizationId: string,
  userId: string,
  service: IntegrationService,
  status: "connected" | "attention"
): Promise<void> {
  await db
    .update(integration)
    .set(
      status === "connected" ? { status, checkedAt: new Date() } : { status }
    )
    .where(
      and(
        eq(integration.organizationId, organizationId),
        eq(integration.userId, userId),
        eq(integration.service, service)
      )
    )
}

/** The person's active schedules that stop with a service: those that post to a channel stop with Slack. */
export async function schedulesUsing(
  db: Db,
  organizationId: string,
  userId: string,
  service: IntegrationService
): Promise<number> {
  if (service !== "slack") return 0
  const rows = await db
    .select({ id: schedule.id })
    .from(schedule)
    .where(
      and(
        eq(schedule.organizationId, organizationId),
        eq(schedule.userId, userId),
        eq(schedule.deliver, "channel"),
        eq(schedule.active, true)
      )
    )
  return rows.length
}

/**
 * Removes a connection and pauses the person's schedules that used it. Returns the tokens it held (to revoke them at
 * the service) and how many schedules paused; null when there was nothing to remove.
 */
export async function removeIntegration(
  db: Db,
  serverSecret: string,
  organizationId: string,
  userId: string,
  service: IntegrationService
): Promise<{ tokens: IntegrationTokens | null; paused: number } | null> {
  let tokens: IntegrationTokens | null = null
  try {
    tokens = await readIntegrationTokens(
      db,
      serverSecret,
      organizationId,
      userId,
      service
    )
  } catch {
    tokens = null
  }
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(integration)
      .where(
        and(
          eq(integration.organizationId, organizationId),
          eq(integration.userId, userId),
          eq(integration.service, service)
        )
      )
      .returning({ service: integration.service })
    if (removed.length === 0) return null
    let paused = 0
    if (service === "slack") {
      const rows = await tx
        .update(schedule)
        .set({ active: false })
        .where(
          and(
            eq(schedule.organizationId, organizationId),
            eq(schedule.userId, userId),
            eq(schedule.deliver, "channel"),
            eq(schedule.active, true)
          )
        )
        .returning({ id: schedule.id })
      paused = rows.length
    }
    return { tokens, paused }
  })
}
