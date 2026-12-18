"use server"

import {
  addDataRole,
  DataRoleInputError,
  getDb,
  removeDataRole,
  updateDataRole,
  type DataRoleKind,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// H12's writes, for owners and admins in the workspace the session is active in; each one in the audit trail.

export type DataRoleResult =
  { ok: true; name: string } | { ok: false; error: string }

type Draft = {
  kind: string
  subject: string
  role: string
  access: Record<string, string>
}

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const failed = (error: unknown): DataRoleResult =>
  error instanceof DataRoleInputError
    ? { ok: false, error: error.field }
    : { ok: false, error: "generic" }

export async function addRole(draft: Draft): Promise<DataRoleResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const made = await addDataRole(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      {
        kind: String(draft?.kind ?? "") as DataRoleKind,
        subject: String(draft?.subject ?? ""),
        role: String(draft?.role ?? ""),
        access: { ...draft?.access },
      }
    )
    await recordChange(tenant, {
      action: "dataRole.saved",
      area: "dataRoles",
      params: { name: made.name, role: made.role },
    })
    revalidatePath("/admin/data-roles", "page")
    return { ok: true, name: made.name }
  } catch (error) {
    return failed(error)
  }
}

export async function changeRole(
  id: string,
  draft: Pick<Draft, "role" | "access">
): Promise<DataRoleResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const role = String(draft?.role ?? "")
    const changed = await updateDataRole(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      String(id),
      { role, access: { ...draft?.access } }
    )
    if (!changed) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "dataRole.saved",
      area: "dataRoles",
      params: { name: changed.name, role: role.trim().replace(/\s+/g, " ") },
    })
    revalidatePath("/admin/data-roles", "page")
    return { ok: true, name: changed.name }
  } catch (error) {
    return failed(error)
  }
}

export async function removeRole(id: string): Promise<DataRoleResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const removed = await removeDataRole(
      getDb(),
      tenant.organizationId,
      String(id)
    )
    if (!removed) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "dataRole.removed",
      area: "dataRoles",
      params: { name: removed.name },
    })
    revalidatePath("/admin/data-roles", "page")
    return { ok: true, name: removed.name }
  } catch {
    return { ok: false, error: "generic" }
  }
}
