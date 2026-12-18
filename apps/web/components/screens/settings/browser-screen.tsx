"use client"

import { useEffect, useRef, useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import {
  addIdentityAction,
  connectManagerAction,
  disconnectManagerAction,
  disconnectWalletAction,
  saveRulesAction,
  signOutIdentityAction,
} from "@/lib/browser/actions"
import type { BrowserPage } from "@/lib/browser/data"

import {
  AddIdentityDialog,
  BrowserView,
  ConnectManagerDialog,
  DisconnectManagerDialog,
  type BrowserRules,
} from "./g8-browser"

/**
 * The browser (G8) with its actions. The rules save as they change (the limit once typing stops); the wallet and the
 * logins send the person to the vault, where cards and logins are kept.
 */
export function BrowserScreen({
  identities,
  wallet,
  manager,
  rules: saved,
  failure,
  logins,
}: BrowserPage) {
  const router = useRouter()
  const [rules, setRules] = useState(saved)
  const [adding, setAdding] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [, startTransition] = useTransition()
  const limitTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(limitTimer.current), [])
  const save = (next: BrowserRules) =>
    startTransition(async () => {
      const result = await saveRulesAction(next).catch(() => ({ ok: false }))
      if (!result.ok && next.limit === rules.limit) setRules(saved)
    })
  const openVault = (tab?: string) =>
    router.push(tab ? `/settings/vault?tab=${tab}` : "/settings/vault")
  return (
    <>
      <BrowserView
        identities={identities}
        wallet={wallet}
        manager={manager}
        rules={rules}
        failure={failure}
        onAdd={() => setAdding(true)}
        onSignOut={(id) =>
          startTransition(async () => {
            await signOutIdentityAction(id)
            router.refresh()
          })
        }
        onOpenVault={() => openVault()}
        onWallet={(action) => {
          if (action === "disconnect")
            startTransition(async () => {
              await disconnectWalletAction()
              router.refresh()
            })
          else openVault("cards")
        }}
        onManager={(action) =>
          action === "connect" ? setConnecting(true) : setDisconnecting(true)
        }
        onRulesChange={(next) => {
          setRules(next)
          window.clearTimeout(limitTimer.current)
          if (next.limit !== rules.limit) {
            if (!/^\d{1,7}$/.test(next.limit.trim())) return
            limitTimer.current = window.setTimeout(() => save(next), 700)
          } else save(next)
        }}
      />
      <AddIdentityDialog
        open={adding}
        logins={logins}
        manager={manager}
        onClose={() => setAdding(false)}
        onOpenVault={() => openVault("logins")}
        onSave={async (draft) => {
          const result = await addIdentityAction(draft)
          if (result.ok) router.refresh()
          return result
        }}
      />
      <ConnectManagerDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onSave={async (input) => {
          const result = await connectManagerAction(input)
          if (result.ok) router.refresh()
          return result
        }}
      />
      {manager && (
        <DisconnectManagerDialog
          open={disconnecting}
          manager={manager}
          onOpenChange={setDisconnecting}
          onConfirm={async () => {
            await disconnectManagerAction()
            setDisconnecting(false)
            router.refresh()
          }}
        />
      )}
    </>
  )
}
