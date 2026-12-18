"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { Notice, SettingsCardSkeleton } from "./admin-parts"

// H10 · Watched channels and runbook defaults (/admin/watch): the Slack channels Eve reads for alerts and how far it
// may go in each (read only, draft replies for approval, reply on its own), then what it does by default when an
// alert fires. Ours: T14 starts watching a channel and writes its skills from the chat, with approval, and has no
// page; here the same choices sit in two settings-list-01 cards, the channels first.

export type WatchMode = "off" | "watch" | "draft" | "reply"

export type WatchedChannel = {
  id: string
  name: string
  purpose: string
  mode: WatchMode
}

/** What stands between the page and Eve reading alerts: the Watches module off, or Slack not set up. */
export type WatchBlocker = "module" | "slack"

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
  blockers = [],
  saved,
  failure,
  error,
  onWatch,
  onMode,
  onRunbook,
  onOpen,
  onRetry,
}: {
  channels: readonly WatchedChannel[]
  runbook: RunbookDefaults
  blockers?: readonly WatchBlocker[]
  /** The change just saved, in words. */
  saved?: string
  /** A change that did not go through: a key of Screens.H10.errors. */
  failure?: string | null
  error?: ScreenError
  /** Opens the page that lifts a blocker: Capabilities or Channels. */
  onOpen?: (blocker: WatchBlocker) => void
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
        ...(["logs", "deploys", "metrics", "incidents"] as const).map(
          (item) => ({
            id: `collect-${item}`,
            label: t(`evidence.${item}`),
            description: t("collectDescription"),
            control: {
              type: "switch" as const,
              checked: runbook.collect.includes(item),
              onChange: (checked: boolean) =>
                onRunbook?.({
                  collect: checked
                    ? [...runbook.collect, item]
                    : runbook.collect.filter((other) => other !== item),
                }),
            },
          })
        ),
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
          {blockers.map((blocker) => (
            <Notice
              key={blocker}
              icon="circle-help"
              title={t(`blocked.${blocker}.title`)}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpen?.(blocker)}
                >
                  {t(`blocked.${blocker}.action`)}
                </Button>
              }
            >
              {t(`blocked.${blocker}.description`)}
            </Notice>
          ))}
          {saved && (
            <Notice tone="success" icon="circle-check" title={t("savedTitle")}>
              {saved}
            </Notice>
          )}
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>
                {t.has(`errors.${failure}`)
                  ? t(`errors.${failure}`)
                  : t("errors.generic")}
              </AlertDescription>
            </Alert>
          )}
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
                description: channel.purpose || t("noPurpose"),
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

const WATCH_FIELDS = new Set(["name", "purpose", "duplicate"])

/** Watch a channel: its name in Slack and what arrives there. Eve starts read only. */
export function WatchDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (
    name: string,
    purpose: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H10")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("closeDialog")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("watchTitle")}</DialogTitle>
          <DialogDescription>{t("watchDescription")}</DialogDescription>
        </DialogHeader>
        {open && <WatchForm onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  )
}

function WatchForm({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (
    name: string,
    purpose: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H10")
  const [name, setName] = useState("")
  const [purpose, setPurpose] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const nameError = failure === "name" || failure === "duplicate"
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        if (!name.trim()) return setFailure("name")
        setFailure(null)
        startTransition(async () => {
          const result = await onSave(name, purpose)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !WATCH_FIELDS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={nameError}>
          <FieldLabel htmlFor="watch-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="watch-name"
            autoComplete="off"
            spellCheck={false}
            maxLength={81}
            placeholder="#alerts"
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {nameError ? (
            <FieldError>{t(`errors.${failure}`)}</FieldError>
          ) : (
            <FieldDescription>{t("nameHint")}</FieldDescription>
          )}
        </Field>
        <Field invalid={failure === "purpose"}>
          <FieldLabel htmlFor="watch-purpose">{t("purposeLabel")}</FieldLabel>
          <Input
            id="watch-purpose"
            autoComplete="off"
            maxLength={120}
            value={purpose}
            onValueChange={(value) => {
              setPurpose(value)
              setFailure(null)
            }}
          />
          {failure === "purpose" ? (
            <FieldError>{t("errors.purpose")}</FieldError>
          ) : (
            <FieldDescription>{t("purposeHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("watchConfirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
