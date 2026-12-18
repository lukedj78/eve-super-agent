"use server"

import {
  addDataModel,
  DataModelInputError,
  getDb,
  removeDataModel,
  setDataModelAccess,
  updateDataModel,
  type DataModelDraft,
} from "@eve-super-agent/db"
import { revalidatePath } from "next/cache"

import { isManager, recordChange } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// The data catalogue's writes (F10), for owners and admins in the workspace the session is active in. Adding, the
// access and removing go in the audit trail. The answer names a key of Screens.F10.errors, never a technical message.

export type CatalogueResult =
  { ok: true; id?: string } | { ok: false; error: string }

async function manager() {
  const tenant = await getSessionTenant()
  return tenant && isManager(tenant) ? tenant : null
}

const done = (id?: string): CatalogueResult => {
  revalidatePath("/knowledge/data", "page")
  return id ? { ok: true, id } : { ok: true }
}

const failed = (error: unknown): CatalogueResult => ({
  ok: false,
  error: error instanceof DataModelInputError ? error.field : "generic",
})

const draftOf = (draft: DataModelDraft): DataModelDraft => ({
  name: String(draft?.name ?? ""),
  description: String(draft?.description ?? ""),
  location: String(draft?.location ?? ""),
  columns: String(draft?.columns ?? ""),
  examples: String(draft?.examples ?? ""),
})

export async function addModel(
  draft: DataModelDraft
): Promise<CatalogueResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const value = draftOf(draft)
    const id = await addDataModel(
      getDb(),
      tenant.organizationId,
      tenant.userId,
      value
    )
    await recordChange(tenant, {
      action: "dataModel.added",
      area: "dataCatalogue",
      params: { name: value.name.trim() },
    })
    return done(id)
  } catch (error) {
    return failed(error)
  }
}

export async function editModel(
  id: string,
  draft: DataModelDraft
): Promise<CatalogueResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const changed = await updateDataModel(
      getDb(),
      tenant.organizationId,
      String(id),
      draftOf(draft)
    )
    return changed ? done() : { ok: false, error: "gone" }
  } catch (error) {
    return failed(error)
  }
}

export async function changeModelAccess(
  id: string,
  access: string
): Promise<CatalogueResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const name = await setDataModelAccess(
      getDb(),
      tenant.organizationId,
      String(id),
      access
    )
    if (!name) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "dataModel.access",
      area: "dataCatalogue",
      params: { name, access: String(access) },
    })
    return done()
  } catch (error) {
    return failed(error)
  }
}

export async function removeModel(id: string): Promise<CatalogueResult> {
  const tenant = await manager()
  if (!tenant) return { ok: false, error: "notAllowed" }
  try {
    const name = await removeDataModel(
      getDb(),
      tenant.organizationId,
      String(id)
    )
    if (!name) return { ok: false, error: "gone" }
    await recordChange(tenant, {
      action: "dataModel.removed",
      area: "dataCatalogue",
      params: { name },
    })
    return done()
  } catch (error) {
    return failed(error)
  }
}
