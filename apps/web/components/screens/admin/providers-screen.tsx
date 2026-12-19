"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import {
  checkModelProvider,
  removeModelProvider,
  routeModelJob,
  saveModelProviderKey,
  type KeyResult,
} from "@/lib/admin/actions"

import { ConfirmDialog } from "../memory/memory-parts"
import {
  ProviderKeyDialog,
  ProvidersView,
  type DeploymentStatus,
  type Provider,
  type ProvidersNotice,
  type Routing,
} from "./h3-providers"

type Change =
  | { kind: "checking"; provider: string }
  | { kind: "route"; job: Routing["job"]; provider: string }
  | { kind: "removed"; provider: string }

/**
 * Model providers (H3) with their writes. A saved key is checked at once and the page says how it went: working,
 * rejected (with the way to replace it), or not reached. A check shows on its row while it runs; removing asks first.
 */
export function ProvidersScreen({
  providers,
  routing,
  deployment,
  addable,
}: {
  providers: Provider[]
  routing: Routing[]
  deployment: DeploymentStatus | null
  addable: { id: string; name: string }[]
}) {
  const t = useTranslations("Screens.H3")
  const [dialog, setDialog] = useState<{ provider?: string } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [notice, setNotice] = useState<ProvidersNotice>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, apply] = useOptimistic(
    { providers, routing },
    (current, change: Change) => {
      if (change.kind === "route")
        return {
          ...current,
          routing: current.routing.map((route) =>
            route.job === change.job
              ? { ...route, provider: change.provider }
              : route
          ),
        }
      if (change.kind === "removed")
        return {
          providers: current.providers.filter((p) => p.id !== change.provider),
          routing: current.routing.map((route) =>
            route.provider === change.provider
              ? { ...route, provider: "default" }
              : route
          ),
        }
      return {
        ...current,
        providers: current.providers.map((p) =>
          p.id === change.provider ? { ...p, status: "checking" as const } : p
        ),
      }
    }
  )
  const nameOf = (id: string) =>
    providers.find((p) => p.id === id)?.name ??
    addable.find((p) => p.id === id)?.name ??
    id
  const settle = (provider: string, result: KeyResult) => {
    if (!result.ok) return setFailure(result.error)
    setNotice(
      result.status === "working"
        ? { kind: "saved", provider }
        : { kind: result.status, provider }
    )
  }
  const replacing = dialog?.provider
    ? { id: dialog.provider, name: nameOf(dialog.provider) }
    : undefined
  return (
    <>
      <ProvidersView
        providers={shown.providers}
        routing={shown.routing}
        deployment={deployment}
        notice={notice}
        failure={failure}
        onAdd={addable.length ? () => setDialog({}) : undefined}
        onReplaceKey={(provider) => setDialog({ provider })}
        onCheck={(provider) => {
          setFailure(null)
          setNotice(undefined)
          startTransition(async () => {
            apply({ kind: "checking", provider })
            const result = await checkModelProvider(provider)
            // A check that passes needs no notice: the row says Working.
            if (result.ok && result.status === "working") return
            settle(provider, result)
          })
        }}
        onRemove={(provider) => setRemoving(provider)}
        onRoute={(job, provider) => {
          setFailure(null)
          startTransition(async () => {
            apply({ kind: "route", job, provider })
            const result = await routeModelJob(job, provider)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
      <ProviderKeyDialog
        open={dialog !== null}
        providers={addable}
        provider={replacing}
        onClose={() => setDialog(null)}
        onSave={async (provider, key) => {
          setFailure(null)
          setNotice(undefined)
          const result = await saveModelProviderKey(provider, key)
          if (result.ok) settle(provider, result)
          return result.ok ? { ok: true } : result
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        destructive
        title={t("removeTitle", { name: removing ? nameOf(removing) : "" })}
        description={t("removeDescription")}
        confirmLabel={t("removeConfirm")}
        cancelLabel={t("cancel")}
        onOpenChange={(open) => !open && setRemoving(null)}
        onConfirm={() => {
          const provider = removing
          setRemoving(null)
          if (!provider) return
          setFailure(null)
          setNotice(undefined)
          startTransition(async () => {
            apply({ kind: "removed", provider })
            const result = await removeModelProvider(provider)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
    </>
  )
}
