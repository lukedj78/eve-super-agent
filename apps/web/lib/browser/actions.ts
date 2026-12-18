"use server"

import {
  addBrowserIdentity,
  connectPasswordManager,
  disconnectPasswordManager,
  getBrowserSettings,
  getDb,
  listVault,
  saveBrowserRules,
  setWalletCard,
  signOutBrowserIdentity,
  VaultInputError,
} from "@eve-super-agent/db"

import type {
  BrowserIdentityDraft,
  BrowserRules,
  BrowserSaveResult,
} from "@/components/screens/settings/g8-browser"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// G8's saves, each for the session's person in the active workspace.

const refused = (error: unknown): BrowserSaveResult => {
  if (error instanceof VaultInputError) return { ok: false, error: error.field }
  throw error
}

export async function addIdentityAction(
  draft: BrowserIdentityDraft
): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const { organizationId, userId } = tenant
  const db = getDb()
  let input
  if (draft.login === "manager") {
    const settings = await getBrowserSettings(db, organizationId, userId)
    if (!settings.manager) return { ok: false, error: "generic" }
    input = {
      name: draft.name,
      site: draft.site,
      login: draft.account,
      source: "manager" as const,
    }
  } else {
    const login = (await listVault(db, organizationId, userId)).logins.find(
      (item) => item.id === draft.login
    )
    if (!login) return { ok: false, error: "generic" }
    input = {
      name: draft.name,
      site: login.site,
      login: login.username,
      source: "vault" as const,
    }
  }
  try {
    await addBrowserIdentity(db, organizationId, userId, input)
    return { ok: true }
  } catch (error) {
    return refused(error)
  }
}

export async function signOutIdentityAction(
  id: string
): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  await signOutBrowserIdentity(
    getDb(),
    tenant.organizationId,
    tenant.userId,
    String(id)
  )
  return { ok: true }
}

export async function saveRulesAction(
  rules: BrowserRules
): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  const limit = String(rules.limit).trim()
  if (!/^\d{1,7}$/.test(limit)) return { ok: false, error: "limit" }
  try {
    await saveBrowserRules(getDb(), tenant.organizationId, tenant.userId, {
      askSignIn: rules.askSignIn === true,
      purchaseLimit: Number(limit),
      keepDays: Number(rules.keep) as 1 | 7 | 30,
    })
    return { ok: true }
  } catch (error) {
    return refused(error)
  }
}

/** The wallet off: Eve pays with no card until the person picks one again. The cards stay in the vault. */
export async function disconnectWalletAction(): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  await setWalletCard(getDb(), tenant.organizationId, tenant.userId, null)
  return { ok: true }
}

export async function connectManagerAction(input: {
  vault: string
  token: string
}): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  const secret = serverSecret()
  if (!tenant || !secret) return { ok: false, error: "generic" }
  try {
    await connectPasswordManager(
      getDb(),
      secret,
      tenant.organizationId,
      tenant.userId,
      { vault: String(input.vault ?? ""), token: String(input.token ?? "") }
    )
    return { ok: true }
  } catch (error) {
    return refused(error)
  }
}

export async function disconnectManagerAction(): Promise<BrowserSaveResult> {
  const tenant = await getSessionTenant()
  if (!tenant) return { ok: false, error: "generic" }
  await disconnectPasswordManager(getDb(), tenant.organizationId, tenant.userId)
  return { ok: true }
}
