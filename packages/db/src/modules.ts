import { eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { tenantSettings } from "./schema/tenant.ts"

// The workspace's modules (H2). The core is always on; every optional module starts off and an owner or admin turns it
// on, for the whole workspace. A module that is off leaves the sidebar and Eve stops using its tools (the agent reads
// `enabledModules` with the rest of the tenant settings; that wiring is a separate step).

export const CORE_MODULES = ["chat", "knowledge"] as const
export const OPTIONAL_MODULES = [
  "browser",
  "code",
  "watches",
  "analyst",
  "support",
  "voice",
] as const
export type CoreModule = (typeof CORE_MODULES)[number]
export type OptionalModule = (typeof OPTIONAL_MODULES)[number]

/** The channel a module needs before it can work. */
export const MODULE_NEEDS: Partial<Record<OptionalModule, "github" | "slack">> =
  { code: "github", support: "slack" }

export function isOptionalModule(value: unknown): value is OptionalModule {
  return (
    typeof value === "string" &&
    (OPTIONAL_MODULES as readonly string[]).includes(value)
  )
}

/** The optional modules this workspace turned on, in the product's order. */
export async function getEnabledModules(
  db: Db,
  organizationId: string
): Promise<OptionalModule[]> {
  const [row] = await db
    .select({ enabledModules: tenantSettings.enabledModules })
    .from(tenantSettings)
    .where(eq(tenantSettings.organizationId, organizationId))
    .limit(1)
  const on = new Set(row?.enabledModules ?? [])
  return OPTIONAL_MODULES.filter((id) => on.has(id))
}

/**
 * Turns an optional module on or off for the workspace and answers whether anything changed. The caller has already
 * checked that the person is an owner or admin of this workspace.
 */
export async function setModule(
  db: Db,
  organizationId: string,
  updatedBy: string,
  id: OptionalModule,
  on: boolean
): Promise<boolean> {
  if (!isOptionalModule(id)) throw new Error(`Unknown module: ${String(id)}`)
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ enabledModules: tenantSettings.enabledModules })
      .from(tenantSettings)
      .where(eq(tenantSettings.organizationId, organizationId))
      .for("update")
      .limit(1)
    const current = new Set(row?.enabledModules ?? [])
    if (current.has(id) === on) return false
    if (on) current.add(id)
    else current.delete(id)
    const enabledModules = OPTIONAL_MODULES.filter((m) => current.has(m))
    await tx
      .insert(tenantSettings)
      .values({ organizationId, enabledModules, updatedBy })
      .onConflictDoUpdate({
        target: tenantSettings.organizationId,
        set: { enabledModules, updatedBy },
      })
    return true
  })
}
