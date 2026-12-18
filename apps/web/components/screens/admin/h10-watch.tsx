"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SettingsCardSkeleton } from "./admin-parts"

// H10 · Watched channels and runbook defaults (/admin/watch): the Slack channels Eve reads for alerts and how far it
// may go in each (read only, draft replies for approval, reply on its own), then what it does by default when an
// alert fires. Ours: T14 starts watching a channel and writes its skills from the chat, with approval, and has no
// page; here the same choices sit in two settings-list-01 cards, the channels first.

export type WatchMode = "off" | "watch" | "draft" | "reply"

export type WatchedChannel = {
  id: string
  name: string
  purpose: string
  alerts: number
  mode: WatchMode
}

export type RunbookDefaults = {
  onAlert: "summarise" | "investigate" | "page"
  collect: readonly ("logs" | "deploys" | "metrics" | "incidents")[]
  quietFrom: string
  quietTo: string
  closeOnResolve: boolean
}

export function WatchView({
  channels,
  runbook,
  error,
  onWatch,
  onMode,
  onRunbook,
  onRetry,
}: {
  channels: readonly WatchedChannel[]
  runbook: RunbookDefaults
  error?: ScreenError
  onWatch?: () => void
  onMode?: (id: string, mode: WatchMode) => void
  onRunbook?: (next: Partial<RunbookDefaults>) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H10")
  const empty = channels.length === 0 && !error
  const modes = (["off", "watch", "draft", "reply"] as const).map((value) => ({
    value,
    label: t(`mode.${value}`),
    tone: (
      {
        off: "neutral",
        watch: "info",
        draft: "violet",
        reply: "success",
      } as const
    )[value],
  }))
  const runbookCard = (
    <SettingsList
      title={t("runbookTitle")}
      description={t("runbookDescription")}
      density="compact"
      rows={[
        {
          id: "on-alert",
          label: t("onAlert"),
          description: t("onAlertDescription"),
          control: {
            type: "select",
            wide: true,
            value: runbook.onAlert,
            options: (["summarise", "investigate", "page"] as const).map(
              (value) => ({
                value,
                label: t(`alert.${value}`),
              })
            ),
            confirm: t("onAlertConfirm"),
            onChange: (value) =>
              onRunbook?.({ onAlert: value as RunbookDefaults["onAlert"] }),
          },
        },
        {
          id: "collect",
          label: t("collect"),
          description: t("collectDescription"),
          control: {
            type: "tags",
            labels: runbook.collect.map((item) => t(`evidence.${item}`)),
          },
        },
        {
          id: "quiet",
          label: t("quiet"),
          description: t("quietDescription"),
          control: {
            type: "time-range",
            from: runbook.quietFrom,
            to: runbook.quietTo,
            fromLabel: t("quietFrom"),
            toLabel: t("quietTo"),
            onChange: (from, to) =>
              onRunbook?.({ quietFrom: from, quietTo: to }),
          },
        },
        {
          id: "close",
          label: t("close"),
          description: t("closeDescription"),
          control: {
            type: "switch",
            checked: runbook.closeOnResolve,
            onChange: (checked) => onRunbook?.({ closeOnResolve: checked }),
          },
        },
      ]}
    />
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onWatch}>
          <Icon name="plus" />
          {t("watch")}
        </Button>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-4">
          {empty ? (
            <ScreenEmpty
              icon="bell"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Button variant="outline" onClick={onWatch}>
                  <Icon name="plus" />
                  {t("watch")}
                </Button>
              }
            />
          ) : (
            <SettingsList
              title={t("channelsTitle")}
              description={t("channelsDescription")}
              density="compact"
              rows={channels.map((channel) => ({
                id: channel.id,
                label: channel.name,
                description: t("channelLine", {
                  purpose: channel.purpose,
                  count: channel.alerts,
                }),
                control: {
                  type: "select",
                  value: channel.mode,
                  options: modes,
                  confirm: t("modeConfirm", { name: channel.name }),
                  onChange: (value) => onMode?.(channel.id, value as WatchMode),
                },
              }))}
              footer={t("channelsFooter")}
            />
          )}
          {runbookCard}
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the head, the watched channels, the runbook defaults. */
export function WatchSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <SettingsCardSkeleton rows={5} control="select" />
        <SettingsCardSkeleton rows={4} control="select" />
      </div>
    </ScreenPageSkeleton>
  )
}
