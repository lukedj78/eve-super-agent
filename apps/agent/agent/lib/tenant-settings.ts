import {
  DEFAULT_TENANT_SETTINGS,
  getDb,
  getTenantSettings,
  type TenantSettings,
} from "@eve-super-agent/db"
import type { DynamicModelContext } from "eve/models"

import { tenantCaller } from "./tenant"

/**
 * The settings of the caller's workspace, read at most once per turn (`ctx.memo`; a dynamic function runs before every
 * model call). The tenant is the verified one from route auth. A caller with no tenant, or an app with no database
 * (`eve dev` on its own), gets the product defaults, never another tenant's settings.
 */
export async function tenantSettings(
  ctx: DynamicModelContext
): Promise<TenantSettings> {
  const caller = tenantCaller(ctx)
  if (!caller || !process.env.DATABASE_URL) return DEFAULT_TENANT_SETTINGS
  return ctx.memo(
    ["tenant-settings", caller.tenantId, ctx.turn?.id ?? null],
    () => getTenantSettings(getDb(), caller.tenantId)
  )
}

/** Whether this tenant left a tool or connection on. For a dynamic tool or connection to ask before it returns itself. */
export function toolEnabled(settings: TenantSettings, name: string): boolean {
  return !settings.disabledTools.includes(name)
}
