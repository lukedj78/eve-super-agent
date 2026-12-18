import "server-only"

import {
  getDb,
  listVault,
  VAULT_LINK_MINUTES,
  vaultLinkOpenUntil,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"
import { cookies } from "next/headers"

import type { VaultItems } from "@/components/screens/settings/g9-vault"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionSignedInAt, getSessionTenant } from "@/lib/session"

// The vault (G9) opens for 15 minutes: from the private link Eve sends (its token held in an httpOnly cookie on this
// browser), or within 15 minutes of signing in, which a passkey does again. Every read and every save asks again.

export const VAULT_COOKIE = "eve_vault"

/** Until when the vault is open for the session's person, or null when it is locked. */
export async function vaultOpenUntil(
  now: Date = new Date()
): Promise<Date | null> {
  const [tenant, signedInAt, store] = await Promise.all([
    getSessionTenant(),
    getSessionSignedInAt(),
    cookies(),
  ])
  if (!tenant || !signedInAt) return null
  const fresh = new Date(signedInAt.getTime() + VAULT_LINK_MINUTES * 60_000)
  const link = await vaultLinkOpenUntil(
    getDb(),
    store.get(VAULT_COOKIE)?.value ?? "",
    tenant.organizationId,
    tenant.userId,
    now
  )
  const until = [fresh, link]
    .filter((date): date is Date => !!date && date > now)
    .sort((a, b) => b.getTime() - a.getTime())[0]
  return until ?? null
}

/** "Today", "Yesterday", "Dec 14" or "Never", in the person's time zone: when Eve last used something. */
export async function lastUsedWording(userId: string, now: Date = new Date()) {
  const [timeZone, format, t] = await Promise.all([
    personTimeZone(userId),
    getFormatter(),
    getTranslations("Screens.G9"),
  ])
  const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone })
  const yesterday = new Date(now.getTime() - 86_400_000)
  return (date: Date | null) =>
    !date
      ? t("never")
      : dayOf(date) === dayOf(now)
        ? t("today")
        : dayOf(date) === dayOf(yesterday)
          ? t("yesterday")
          : format.dateTime(date, {
              timeZone,
              month: "short",
              day: "numeric",
              ...(date.getFullYear() === now.getFullYear()
                ? {}
                : { year: "numeric" }),
            })
}

export type VaultPage =
  | { locked: true }
  | {
      locked: false
      /** When the vault closes, ms since epoch: the page counts down to it. */
      closesAt: number
      items: VaultItems
    }

export async function getVaultPage(now: Date = new Date()): Promise<VaultPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const until = await vaultOpenUntil(now)
  if (!until) return { locked: true }
  const [vault, wording] = await Promise.all([
    listVault(getDb(), tenant.organizationId, tenant.userId),
    lastUsedWording(tenant.userId, now),
  ])
  return {
    locked: false,
    closesAt: until.getTime(),
    items: {
      logins: vault.logins.map((login) => ({
        id: login.id,
        site: login.site,
        username: login.username,
        lastUsed: wording(login.lastUsedAt),
      })),
      cards: vault.cards.map((card) => ({
        id: card.id,
        brand: card.brand,
        last4: card.last4,
        holder: card.holder,
        expires: card.expires,
        primary: card.primary || undefined,
      })),
      addresses: vault.addresses,
      contacts: vault.contacts,
    },
  }
}
