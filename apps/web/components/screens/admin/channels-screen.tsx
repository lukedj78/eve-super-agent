"use client"

import { useState, useTransition } from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { checkWorkspaceChannel, removeChannel } from "@/lib/channels/actions"

import { ConfirmDialog } from "../memory/memory-parts"
import {
  ChannelDialog,
  ChannelsView,
  type Channel,
  type ChannelDetails,
  type ChannelKind,
  type ChannelsNotice,
} from "./h7-channels"

/**
 * Channels (H7) with their actions. Set up goes to the service's page when the channel's app is on the server, and
 * otherwise says which settings it needs; Manage shows where a channel is installed, checks it again or removes it
 * (after a yes); webhooks open their own page.
 */
export function ChannelsScreen({
  channels,
  details,
  installable,
  notice: initialNotice,
  failure: initialFailure,
}: {
  channels: Channel[]
  details: Partial<Record<ChannelKind, ChannelDetails>>
  installable: ChannelKind[]
  notice?: ChannelsNotice
  failure?: string | null
}) {
  const t = useTranslations("Screens.H7")
  const locale = useLocale()
  const format = useFormatter()
  const router = useRouter()
  const [open, setOpen] = useState<ChannelKind>()
  const [removing, setRemoving] = useState<ChannelKind>()
  const [connecting, setConnecting] = useState<ChannelKind>()
  const [notice, setNotice] = useState(initialNotice)
  const [failure, setFailure] = useState(initialFailure)
  const [checking, startCheck] = useTransition()
  const [, startTransition] = useTransition()
  const install = (kind: ChannelKind) => {
    setConnecting(kind)
    // A route handler that sends the browser on to the service's own page: a full load, not an app route.
    const start = new URL(`/api/channels/${kind}/start`, window.location.origin)
    start.searchParams.set("locale", locale)
    window.location.assign(start.href)
  }
  const shown = channels.map((channel) =>
    channel.kind === connecting
      ? { ...channel, status: "connecting" as const }
      : channel
  )
  return (
    <>
      <ChannelsView
        channels={shown}
        notice={notice}
        failure={failure}
        onAction={(kind) => {
          setFailure(null)
          if (kind === "webhook") return router.push("/admin/webhooks")
          const channel = channels.find((item) => item.kind === kind)
          if (
            installable.includes(kind) &&
            (channel?.status === "setup" || channel?.status === "expired")
          )
            return install(kind)
          if (details[kind]) setOpen(kind)
        }}
      />
      <ChannelDialog
        kind={open}
        details={open ? details[open] : undefined}
        checking={checking}
        onClose={() => setOpen(undefined)}
        onOpenNumber={() => router.push("/settings/channels/number")}
        onReconnect={() => open && install(open)}
        onRemove={() => {
          setRemoving(open)
          setOpen(undefined)
        }}
        onCheck={() => {
          const kind = open
          if (!kind) return
          setNotice(undefined)
          startCheck(async () => {
            const result = await checkWorkspaceChannel(kind)
            setOpen(undefined)
            if (!result.ok) return setFailure(result.error)
            setNotice(
              result.outcome === "passed"
                ? { kind: "checked", channel: kind, detail: result.account }
                : result.outcome === "rejected"
                  ? {
                      kind: "expired",
                      channel: kind,
                      detail: format.dateTime(new Date(), {
                        month: "short",
                        day: "numeric",
                      }),
                    }
                  : { kind: "unreachable", channel: kind }
            )
          })
        }}
      />
      <ConfirmDialog
        open={removing !== undefined}
        destructive
        title={t("removeTitle", {
          name: removing ? t(`kind.${removing}.name`) : "",
        })}
        description={t("removeDescription")}
        confirmLabel={t("removeConfirm")}
        cancelLabel={t("cancel")}
        onOpenChange={(next) => !next && setRemoving(undefined)}
        onConfirm={() => {
          const kind = removing
          setRemoving(undefined)
          if (!kind) return
          setFailure(null)
          setNotice(undefined)
          startTransition(async () => {
            const result = await removeChannel(kind)
            if (!result.ok) return setFailure(result.error)
            setNotice({ kind: "removed", channel: kind })
          })
        }}
      />
    </>
  )
}
