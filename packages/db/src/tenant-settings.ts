import { eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { tenantSettings } from "./schema/tenant.ts"

/** The models a tenant may choose, through the Vercel AI Gateway. The first is the product default. */
export const TENANT_MODELS = [
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-opus-5.5",
  "anthropic/claude-haiku-5.5",
] as const
export type TenantModel = (typeof TENANT_MODELS)[number]
export const DEFAULT_MODEL: TenantModel = TENANT_MODELS[0]

/** The longest tenant instruction. It joins every model call, so it stays short. */
export const TENANT_INSTRUCTIONS_MAX_LENGTH = 2000

export type TenantSettings = {
  model: TenantModel
  instructions: string | null
  disabledTools: readonly string[]
}

export const DEFAULT_TENANT_SETTINGS: TenantSettings = {
  model: DEFAULT_MODEL,
  instructions: null,
  disabledTools: [],
}

export function isTenantModel(value: unknown): value is TenantModel {
  return (
    typeof value === "string" &&
    (TENANT_MODELS as readonly string[]).includes(value)
  )
}

/**
 * A tenant's settings, with the product defaults where the tenant chose nothing. A stored model that is no longer in the
 * allow-list (it was retired) falls back to the default instead of failing the turn.
 */
export async function getTenantSettings(
  db: Db,
  organizationId: string
): Promise<TenantSettings> {
  const [row] = await db
    .select()
    .from(tenantSettings)
    .where(eq(tenantSettings.organizationId, organizationId))
    .limit(1)
  if (!row) return DEFAULT_TENANT_SETTINGS
  return {
    model: isTenantModel(row.model) ? row.model : DEFAULT_MODEL,
    instructions: row.instructions?.trim()
      ? row.instructions.slice(0, TENANT_INSTRUCTIONS_MAX_LENGTH)
      : null,
    disabledTools: row.disabledTools,
  }
}

/** Saves a tenant's settings. The caller has already checked that the person is an owner or admin of this tenant. */
export async function saveTenantSettings(
  db: Db,
  organizationId: string,
  updatedBy: string,
  next: {
    model?: TenantModel | null
    instructions?: string | null
    disabledTools?: string[]
  }
): Promise<void> {
  if (next.model != null && !isTenantModel(next.model))
    throw new Error(`Unknown model: ${String(next.model)}`)
  if (
    next.instructions &&
    next.instructions.length > TENANT_INSTRUCTIONS_MAX_LENGTH
  ) {
    throw new Error(
      `Instructions are longer than ${TENANT_INSTRUCTIONS_MAX_LENGTH} characters`
    )
  }
  const values = { ...next, updatedBy }
  await db
    .insert(tenantSettings)
    .values({ organizationId, ...values })
    .onConflictDoUpdate({ target: tenantSettings.organizationId, set: values })
}
