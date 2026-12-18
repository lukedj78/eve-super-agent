import "server-only"

import { boardsEnabled } from "@/components/boards/enabled"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

/**
 * H13: the page is for owners and admins only (it explains how the product is built); for a member it does not exist.
 * The catalogue itself is static (lib/templates/catalogue.ts); the page only adds whether the boards answer here.
 */
export async function getTemplatesPage(): Promise<{ boards: boolean } | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  return { boards: boardsEnabled() }
}
