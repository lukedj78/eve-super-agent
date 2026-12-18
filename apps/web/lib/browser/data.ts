import "server-only"

import {
  getBrowserSettings,
  getDb,
  listBrowserIdentities,
  listVault,
} from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type {
  BrowserIdentity,
  BrowserRules,
  BrowserVaultLogin,
  BrowserWallet,
} from "@/components/screens/settings/g8-browser"
import { getSessionTenant } from "@/lib/session"
import { lastUsedWording } from "@/lib/vault/data"

// The browser page (G8): the session's person's identities, wallet (the vault's default card), password manager and
// rules in the active workspace. The vault's logins are listed for Add identity by site and username only.

export type BrowserPage = {
  identities: BrowserIdentity[]
  wallet?: BrowserWallet
  manager?: string
  rules: BrowserRules
  failure?: string
  logins: BrowserVaultLogin[]
}

export async function getBrowserPage(
  now: Date = new Date()
): Promise<BrowserPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const { organizationId, userId } = tenant
  const db = getDb()
  const [identities, settings, vault, wording, format] = await Promise.all([
    listBrowserIdentities(db, organizationId, userId),
    getBrowserSettings(db, organizationId, userId),
    listVault(db, organizationId, userId),
    lastUsedWording(userId, now),
    getFormatter(),
  ])
  const card = vault.cards.find((item) => item.primary)
  return {
    identities: identities.map((identity) => ({
      id: identity.id,
      name: identity.name,
      site: identity.site,
      login: identity.login,
      source: identity.source,
      lastUsed: wording(identity.lastUsedAt),
      status: identity.status,
    })),
    wallet: card
      ? {
          brand: card.brand,
          last4: card.last4,
          expires: card.expires,
          limit: format.number(settings.purchaseLimit, {
            style: "currency",
            currency: "EUR",
            maximumFractionDigits: 0,
          }),
        }
      : undefined,
    manager: settings.manager ?? undefined,
    rules: {
      askSignIn: settings.askSignIn,
      limit: String(settings.purchaseLimit),
      keep: String(settings.keepDays) as BrowserRules["keep"],
    },
    failure: identities.find((identity) => identity.status === "failed")?.id,
    logins: vault.logins.map((login) => ({
      id: login.id,
      site: login.site,
      username: login.username,
    })),
  }
}
