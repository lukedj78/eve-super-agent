import {
  DATA_SOURCES,
  dataRoleCandidates,
  getDb,
  listDataRoles,
} from "@eve-super-agent/db"

import type {
  DataRole,
  DataSource,
} from "@/components/screens/admin/h12-data-roles"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Data roles (H12) as the page shows them: the roles of the workspace, the sources they cover, and the people who have
// none yet. Owners and admins only.

export type DataRolesPage = {
  sources: DataSource[]
  roles: DataRole[]
  candidates: { id: string; name: string }[]
}

/** H12, for owners and admins; null for a member. */
export async function getDataRolesPage(): Promise<DataRolesPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [roles, candidates] = await Promise.all([
    listDataRoles(db, tenant.organizationId),
    dataRoleCandidates(db, tenant.organizationId),
  ])
  return {
    sources: [...DATA_SOURCES],
    roles: roles.map(({ id, kind, name, role, access }) => ({
      id,
      kind,
      name,
      role,
      access,
    })),
    candidates,
  }
}
