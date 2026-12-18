"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import {
  addWatchedChannel,
  changeRunbook,
  changeWatchMode,
} from "@/lib/watch/actions"

import {
  WatchDialog,
  WatchView,
  type RunbookDefaults,
  type WatchBlocker,
  type WatchedChannel,
  type WatchMode,
} from "./h10-watch"

type Change =
  | { kind: "mode"; id: string; mode: WatchMode }
  | { kind: "runbook"; change: Partial<RunbookDefaults> }

/**
 * Watched channels (H10) with their writes: each choice holds at once and the page says so; one that does not go
 * through rolls back. Watch a channel adds it read only.
 */
export function WatchScreen({
  channels,
  runbook,
  blockers,
}: {
  channels: WatchedChannel[]
  runbook: RunbookDefaults
  blockers: WatchBlocker[]
}) {
  const t = useTranslations("Screens.H10")
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, apply] = useOptimistic(
    { channels, runbook },
    (current, change: Change) =>
      change.kind === "mode"
        ? {
            ...current,
            channels: current.channels.map((channel) =>
              channel.id === change.id
                ? { ...channel, mode: change.mode }
                : channel
            ),
          }
        : { ...current, runbook: { ...current.runbook, ...change.change } }
  )
  return (
    <>
      <WatchView
        channels={shown.channels}
        runbook={shown.runbook}
        blockers={blockers}
        saved={saved}
        failure={failure}
        onOpen={(blocker) =>
          router.push(
            blocker === "module" ? "/admin/capabilities" : "/admin/channels"
          )
        }
        onWatch={() => {
          setFailure(null)
          setAdding(true)
        }}
        onMode={(id, mode) => {
          const name = channels.find((channel) => channel.id === id)?.name ?? ""
          setFailure(null)
          setSaved(undefined)
          startTransition(async () => {
            apply({ kind: "mode", id, mode })
            const result = await changeWatchMode(id, mode)
            if (!result.ok) return setFailure(result.error)
            setSaved(t("savedMode", { name, mode: t(`mode.${mode}`) }))
          })
        }}
        onRunbook={(change) => {
          setFailure(null)
          setSaved(undefined)
          startTransition(async () => {
            apply({ kind: "runbook", change })
            const result = await changeRunbook(change)
            if (!result.ok) return setFailure(result.error)
            setSaved(t("savedRunbook"))
          })
        }}
      />
      <WatchDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSave={async (name, purpose) => {
          setSaved(undefined)
          const result = await addWatchedChannel(name, purpose)
          if (!result.ok) return result
          setSaved(t("savedWatch", { name: result.name ?? name }))
          return { ok: true }
        }}
      />
    </>
  )
}
