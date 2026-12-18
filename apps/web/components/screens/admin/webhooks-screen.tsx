"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import {
  createEndpoint,
  deleteEndpoint,
  pauseEndpoint,
  rotateEndpointToken,
  type TokenResult,
} from "@/lib/webhooks/actions"

import { ConfirmDialog } from "../memory/memory-parts"
import {
  WebhookDialog,
  WebhooksView,
  type Delivery,
  type Webhook,
} from "./h9-webhooks"

type Change =
  | { kind: "pause"; id: string; paused: boolean }
  | { kind: "deleted"; id: string }

/**
 * Webhooks (H9) with their writes. A new endpoint, or a new token for one, shows its token once above the list with
 * the address to paste in the other system; making a new token and deleting ask first, because both break the other
 * system's calls. Pausing shows on the row at once.
 */
export function WebhooksScreen({
  webhooks,
  deliveries,
}: {
  webhooks: Webhook[]
  deliveries: Delivery[]
}) {
  const t = useTranslations("Screens.H9")
  const [creating, setCreating] = useState(false)
  const [confirm, setConfirm] = useState<{
    kind: "rotate" | "delete"
    hook: Webhook
  } | null>(null)
  const [token, setToken] = useState<{
    endpoint: string
    token: string
    url: string
  }>()
  const [copied, setCopied] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, apply] = useOptimistic(webhooks, (current, change: Change) =>
    change.kind === "deleted"
      ? current.filter((hook) => hook.id !== change.id)
      : current.map((hook) =>
          hook.id === change.id
            ? {
                ...hook,
                state: change.paused
                  ? ("paused" as const)
                  : ("active" as const),
              }
            : hook
        )
  )
  const show = (result: TokenResult) => {
    if (!result.ok) return setFailure(result.error)
    setCopied(undefined)
    setToken({
      endpoint: result.endpoint,
      token: result.token,
      url: new URL(result.path, window.location.origin).href,
    })
  }
  const hook = confirm?.hook
  return (
    <>
      <WebhooksView
        webhooks={shown}
        deliveries={deliveries}
        newToken={token}
        copied={copied}
        failure={failure}
        onCreate={() => {
          setFailure(null)
          setCreating(true)
        }}
        onCopy={(value) => {
          void navigator.clipboard
            ?.writeText(value)
            .then(() => setCopied(value))
            .catch(() => {})
        }}
        onRotate={(id) => {
          const target = webhooks.find((item) => item.id === id)
          if (target) setConfirm({ kind: "rotate", hook: target })
        }}
        onPause={(id) => {
          const target = webhooks.find((item) => item.id === id)
          if (!target) return
          const paused = target.state !== "paused"
          setFailure(null)
          startTransition(async () => {
            apply({ kind: "pause", id, paused })
            const result = await pauseEndpoint(id, paused)
            if (!result.ok) setFailure(result.error)
          })
        }}
        onDelete={(id) => {
          const target = webhooks.find((item) => item.id === id)
          if (target) setConfirm({ kind: "delete", hook: target })
        }}
      />
      <WebhookDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSave={async (name, starts) => {
          setFailure(null)
          const result = await createEndpoint(name, starts)
          if (!result.ok) return result
          show(result)
          return { ok: true }
        }}
      />
      <ConfirmDialog
        open={confirm !== null}
        destructive={confirm?.kind === "delete"}
        title={
          confirm?.kind === "delete"
            ? t("deleteTitle", { name: hook?.name ?? "" })
            : t("rotateTitle", { name: hook?.name ?? "" })
        }
        description={
          confirm?.kind === "delete"
            ? t("deleteDescription")
            : t("rotateDescription")
        }
        confirmLabel={
          confirm?.kind === "delete" ? t("deleteConfirm") : t("rotateConfirm")
        }
        cancelLabel={t("cancel")}
        onOpenChange={(open) => !open && setConfirm(null)}
        onConfirm={() => {
          const current = confirm
          setConfirm(null)
          if (!current) return
          setFailure(null)
          if (current.kind === "rotate")
            return startTransition(async () => {
              show(await rotateEndpointToken(current.hook.id))
            })
          if (token?.endpoint === current.hook.name) setToken(undefined)
          startTransition(async () => {
            apply({ kind: "deleted", id: current.hook.id })
            const result = await deleteEndpoint(current.hook.id)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
    </>
  )
}
