"use client"

import { useEffect, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { authClient } from "@/lib/auth-client"
import {
  deleteVaultItemAction,
  importLoginsAction,
  saveVaultItemAction,
} from "@/lib/vault/actions"
import type { VaultPage } from "@/lib/vault/data"

import {
  VaultItemDialog,
  VaultView,
  type VaultImportNotice,
  type VaultItemDraft,
  type VaultItemKind,
  type VaultTab,
} from "./g9-vault"

/**
 * The vault (G9) with its actions. The time left counts down on the page and the vault locks itself when it runs
 * out; Unlock asks for the person's passkey, which signs them in again and opens it for another fifteen minutes.
 */
export function VaultScreen({
  page,
  tab: initialTab,
}: {
  page: VaultPage
  tab?: VaultTab
}) {
  const t = useTranslations("Screens.G9")
  const router = useRouter()
  const [tab, setTab] = useState<VaultTab>(initialTab ?? "logins")
  const [now, setNow] = useState(() => Date.now())
  const [dialog, setDialog] = useState<{
    kind: VaultItemKind
    item?: { id: string; values: VaultItemDraft }
  }>()
  const [importing, startImport] = useTransition()
  const [importNotice, setImportNotice] = useState<VaultImportNotice>()
  const [unlocking, startUnlock] = useTransition()
  const [unlockFailed, setUnlockFailed] = useState(false)
  const closesAt = page.locked ? 0 : page.closesAt
  useEffect(() => {
    if (!closesAt) return
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= closesAt) router.refresh()
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [closesAt, router])
  const locked = page.locked || now >= closesAt
  const items = page.locked
    ? { logins: [], cards: [], addresses: [], contacts: [] }
    : page.items
  const minutes = Math.max(1, Math.ceil((closesAt - now) / 60_000))
  const valuesOf = (kind: VaultItemKind, id: string): VaultItemDraft => {
    if (kind === "logins") {
      const login = items.logins.find((item) => item.id === id)
      return { site: login?.site ?? "", username: login?.username ?? "" }
    }
    if (kind === "cards") {
      const card = items.cards.find((item) => item.id === id)
      return {
        brand: card?.brand ?? "",
        last4: card?.last4 ?? "",
        holder: card?.holder ?? "",
        expires: card?.expires ?? "",
        primary: card?.primary === true,
      }
    }
    if (kind === "addresses") {
      const address = items.addresses.find((item) => item.id === id)
      return { label: address?.label ?? "", lines: address?.lines ?? "" }
    }
    const contact = items.contacts.find((item) => item.id === id)
    return { name: contact?.name ?? "", detail: contact?.detail ?? "" }
  }
  const done = <T extends { ok: boolean; error?: string }>(result: T) => {
    if (result.ok) router.refresh()
    else if (result.error === "locked") router.refresh()
    return result
  }
  return (
    <>
      <VaultView
        items={items}
        tab={tab}
        closesIn={t("minutes", { count: minutes })}
        locked={locked}
        onTabChange={setTab}
        onAdd={() => setDialog({ kind: tab === "import" ? "logins" : tab })}
        onEdit={(kind, id) =>
          setDialog({ kind, item: { id, values: valuesOf(kind, id) } })
        }
        importing={importing}
        importNotice={importNotice}
        onImport={(files) => {
          const file = files[0]
          if (!file) return
          setImportNotice(undefined)
          startImport(async () => {
            const result = await file
              .text()
              .then((csv) => importLoginsAction(csv))
              .catch((): VaultImportNotice => ({ kind: "failed" }))
            if (result.kind === "locked") return router.refresh()
            setImportNotice(result)
            if (result.kind === "imported") router.refresh()
          })
        }}
        unlocking={unlocking}
        unlockFailed={unlockFailed}
        onUnlock={() => {
          setUnlockFailed(false)
          startUnlock(async () => {
            const result = await authClient.signIn
              .passkey()
              .catch(() => ({ error: true }))
            if (!result || result.error) return setUnlockFailed(true)
            setNow(Date.now())
            router.refresh()
          })
        }}
        onRetry={() => router.refresh()}
      />
      <VaultItemDialog
        open={Boolean(dialog)}
        kind={dialog?.kind ?? "logins"}
        item={dialog?.item}
        onClose={() => setDialog(undefined)}
        onSave={async (draft) =>
          done(
            await saveVaultItemAction(
              dialog?.kind ?? "logins",
              draft,
              dialog?.item?.id
            )
          )
        }
        onDelete={async (id) => done(await deleteVaultItemAction(id))}
      />
    </>
  )
}
