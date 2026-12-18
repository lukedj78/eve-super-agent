"use server"

import {
  deleteVaultItem,
  getDb,
  importVaultLogins,
  parseLoginsCsv,
  saveVaultItem,
  VaultInputError,
  type VaultInput,
} from "@eve-super-agent/db"

import type {
  VaultImportNotice,
  VaultItemDraft,
  VaultItemKind,
  VaultSaveResult,
} from "@/components/screens/settings/g9-vault"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"
import { vaultOpenUntil } from "@/lib/vault/data"

// G9's saves. Each one checks again that the vault is open for the session's person: a page left open past its
// fifteen minutes cannot write.

const text = (draft: VaultItemDraft, name: string) => String(draft[name] ?? "")

function inputOf(kind: VaultItemKind, draft: VaultItemDraft): VaultInput {
  if (kind === "logins")
    return {
      kind: "login",
      site: text(draft, "site"),
      username: text(draft, "username"),
      password: text(draft, "password"),
    }
  if (kind === "cards")
    return {
      kind: "card",
      brand: text(draft, "brand"),
      last4: text(draft, "last4"),
      holder: text(draft, "holder"),
      expires: text(draft, "expires"),
      primary: draft.primary === true,
    }
  if (kind === "addresses")
    return {
      kind: "address",
      label: text(draft, "label"),
      lines: text(draft, "lines"),
    }
  return {
    kind: "contact",
    name: text(draft, "name"),
    detail: text(draft, "detail"),
  }
}

async function openTenant() {
  const tenant = await getSessionTenant()
  if (!tenant || !(await vaultOpenUntil())) return null
  return tenant
}

export async function saveVaultItemAction(
  kind: VaultItemKind,
  draft: VaultItemDraft,
  id?: string
): Promise<VaultSaveResult> {
  const tenant = await openTenant()
  if (!tenant) return { ok: false, error: "locked" }
  const secret = serverSecret()
  if (!secret) return { ok: false, error: "generic" }
  try {
    await saveVaultItem(
      getDb(),
      secret,
      tenant.organizationId,
      tenant.userId,
      inputOf(kind, draft),
      id
    )
    return { ok: true }
  } catch (error) {
    if (error instanceof VaultInputError)
      return {
        ok: false,
        error: error.field === "id" ? "generic" : error.field,
      }
    throw error
  }
}

export async function deleteVaultItemAction(
  id: string
): Promise<VaultSaveResult> {
  const tenant = await openTenant()
  if (!tenant) return { ok: false, error: "locked" }
  const deleted = await deleteVaultItem(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    String(id)
  )
  return deleted ? { ok: true } : { ok: false, error: "generic" }
}

/** Imports a passwords CSV read in the page; the file itself is not kept. */
export async function importLoginsAction(
  csv: string
): Promise<VaultImportNotice | { kind: "locked" }> {
  const tenant = await openTenant()
  if (!tenant) return { kind: "locked" }
  const secret = serverSecret()
  if (!secret || typeof csv !== "string" || csv.length > 2_000_000)
    return { kind: "failed" }
  const { logins, skipped } = parseLoginsCsv(csv)
  if (logins.length === 0) return { kind: "unreadable" }
  const { added, updated } = await importVaultLogins(
    getDb(),
    secret,
    tenant.organizationId,
    tenant.userId,
    logins
  )
  return { kind: "imported", added, updated, skipped }
}
