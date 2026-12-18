"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Spinner } from "@eve-super-agent/ui/components/spinner"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { Notice } from "./admin-parts"

// H7 · Channels (/admin/channels): where people reach Eve and where Eve posts: Slack, Discord, email, iMessage,
// GitHub, Linear and webhooks, each with its state and the one action it needs (set up, manage, reconnect). Follows
// T1 (Slack), T5 (Discord), T13 (email, GitHub, Linear), T14 (webhook) and T21 (iMessage), which each wire one
// channel in code; ours is the single page that lists them with their state. Brand logos are not drawn: each channel
// has a plain icon.

export type ChannelKind =
  "slack" | "discord" | "email" | "texts" | "github" | "linear" | "webhook"

export type Channel = {
  kind: ChannelKind
  status: "connected" | "setup" | "expired" | "connecting"
  /** Where it reaches: channels, an address, repositories. */
  detail?: string
}

export type ChannelsNotice = {
  kind: "expired" | "connected" | "checked" | "unreachable" | "removed"
  channel: ChannelKind
  detail?: string
}

const ICONS: Record<ChannelKind, IconName> = {
  slack: "message-square-text",
  discord: "message-square",
  email: "mail",
  texts: "smartphone",
  github: "code-xml",
  linear: "square-check",
  webhook: "link",
}

export function ChannelsView({
  channels,
  notice,
  failure,
  error,
  onAction,
  onRetry,
}: {
  channels: readonly Channel[]
  notice?: ChannelsNotice
  /** A change that did not go through: a key of Screens.H7.errors. */
  failure?: string | null
  error?: ScreenError
  /** Set up, manage or reconnect, by the channel's state. */
  onAction?: (kind: ChannelKind) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H7")
  const connected = channels.filter((c) => c.status === "connected").length
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      badges={
        !error && (
          <Badge variant="outline">
            {t("count", { count: connected, total: channels.length })}
          </Badge>
        )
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
          {notice?.kind === "expired" && (
            <Notice
              tone="destructive"
              icon="circle-alert"
              title={t("expiredTitle", {
                name: t(`kind.${notice.channel}.name`),
              })}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAction?.(notice.channel)}
                >
                  {t("action.expired")}
                </Button>
              }
            >
              {t("expiredDescription", { date: notice.detail ?? "" })}
            </Notice>
          )}
          {notice?.kind === "connected" && (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("connectedTitle", {
                name: t(`kind.${notice.channel}.name`),
              })}
            >
              {notice.detail}
            </Notice>
          )}
          {notice?.kind === "checked" && (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("checkPassed", {
                name: t(`kind.${notice.channel}.name`),
              })}
            >
              {t("checkPassedDescription", { account: notice.detail ?? "" })}
            </Notice>
          )}
          {notice?.kind === "unreachable" && (
            <Notice
              icon="circle-help"
              title={t("checkUnreachable", {
                name: t(`kind.${notice.channel}.name`),
              })}
            >
              {t("checkUnreachableDescription")}
            </Notice>
          )}
          {notice?.kind === "removed" && (
            <Notice
              icon="circle-check"
              title={t("removedTitle", {
                name: t(`kind.${notice.channel}.name`),
              })}
            />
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
          <ItemGroup className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
            {channels.map((channel) => (
              <Item key={channel.kind} variant="outline" className="min-w-0">
                <ItemMedia variant="icon">
                  <Icon name={ICONS[channel.kind]} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    {t(`kind.${channel.kind}.name`)}
                    <Status status={channel.status} />
                  </ItemTitle>
                  <ItemDescription>
                    {t(`kind.${channel.kind}.does`)}
                  </ItemDescription>
                </ItemContent>
                <ItemFooter className="min-w-0">
                  <span className="min-w-0 truncate text-sm text-muted-foreground">
                    {channel.detail ?? t("notSet")}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={channel.status === "connecting"}
                    aria-label={t("actionName", {
                      action: t(`action.${channel.status}`),
                      name: t(`kind.${channel.kind}.name`),
                    })}
                    onClick={() => onAction?.(channel.kind)}
                  >
                    {t(`action.${channel.status}`)}
                  </Button>
                </ItemFooter>
              </Item>
            ))}
          </ItemGroup>
        </div>
      )}
    </ScreenPage>
  )
}

function Status({ status }: { status: Channel["status"] }) {
  const t = useTranslations("Screens.H7.state")
  if (status === "connecting")
    return (
      <Badge variant="info">
        <Spinner />
        {t("connecting")}
      </Badge>
    )
  const variant =
    status === "connected"
      ? "success"
      : status === "expired"
        ? "destructive"
        : "solid"
  return <Badge variant={variant}>{t(status)}</Badge>
}

/** The shape of the loaded page: the head, seven channel cards three to a row. */
export function ChannelsSkeleton() {
  return (
    <ScreenPageSkeleton actions={0} badges>
      <ItemGroup className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 7 }, (_, i) => (
          <Item key={i} variant="outline" className="min-w-0">
            <ItemMedia>
              <Skeleton shape="box" className="size-8" />
            </ItemMedia>
            <ItemContent>
              <div className="flex items-center gap-2">
                <Skeleton shape="line" className="h-3.5 w-20" />
                <Skeleton shape="pill" className="h-5 w-20" />
              </div>
              <Skeleton shape="line" className="h-3.5 w-4/5" />
            </ItemContent>
            <ItemFooter>
              <Skeleton shape="line" className="h-3.5 w-32" />
              <Skeleton shape="field" className="h-8 w-20" />
            </ItemFooter>
          </Item>
        ))}
      </ItemGroup>
    </ScreenPageSkeleton>
  )
}

/** What the channel dialog shows: the settings still missing, or where the channel is and how it was last checked. */
export type ChannelDetails =
  | { mode: "missing"; settings: readonly string[] }
  | {
      mode: "installed"
      account: string
      addedBy?: string
      addedOn: string
      lastCheck?: string
      status: "connected" | "expired"
    }
  | {
      mode: "server"
      label: "address" | "numbers"
      value: string
      setting: string
    }

/**
 * One channel's dialog: Set up when its settings are not on the server (which ones, by name), Manage for one installed
 * (where, by whom, the last check, Check now, Reconnect, Remove), and the value the server sets for email and texts.
 */
export function ChannelDialog({
  kind,
  details,
  checking,
  onClose,
  onCheck,
  onReconnect,
  onRemove,
  onOpenNumber,
}: {
  kind?: ChannelKind
  details?: ChannelDetails
  checking?: boolean
  onClose: () => void
  onCheck?: () => void
  onReconnect?: () => void
  onRemove?: () => void
  onOpenNumber?: () => void
}) {
  const t = useTranslations("Screens.H7")
  const name = kind ? t(`kind.${kind}.name`) : ""
  return (
    <Dialog
      open={Boolean(kind && details)}
      onOpenChange={(next) => !next && onClose()}
    >
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {details?.mode === "missing"
              ? t("setupTitle", { name })
              : t("manageTitle", { name })}
          </DialogTitle>
          <DialogDescription>
            {details?.mode === "missing"
              ? t("setupDescription")
              : kind
                ? t(`kind.${kind}.does`)
                : ""}
          </DialogDescription>
        </DialogHeader>
        {details?.mode === "missing" && (
          <ItemGroup bleed aria-label={t("setupSettings")}>
            {details.settings.map((setting) => (
              <Item key={setting} size="row">
                <ItemMedia variant="icon">
                  <Icon name="key" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    <span className="font-mono">{setting}</span>
                  </ItemTitle>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}
        {details?.mode === "installed" && (
          <ItemGroup bleed>
            <Fact label={t("installedIn")}>
              {details.account}
              <Status status={details.status} />
            </Fact>
            <Fact label={t("addedBy")}>
              {details.addedBy
                ? t("addedOn", { name: details.addedBy, date: details.addedOn })
                : t("addedOnNobody", { date: details.addedOn })}
            </Fact>
            <Fact label={t("lastCheck")}>
              {details.lastCheck ?? t("neverChecked")}
            </Fact>
          </ItemGroup>
        )}
        {details?.mode === "server" && (
          <ItemGroup bleed>
            <Fact label={t(details.label)}>{details.value}</Fact>
            <Item size="row">
              <ItemContent>
                <ItemDescription>
                  {t("setOnServer", { setting: details.setting })}
                </ItemDescription>
              </ItemContent>
            </Item>
          </ItemGroup>
        )}
        <DialogFooter>
          {details?.mode === "installed" ? (
            <>
              <Button variant="destructive-outline" onClick={onRemove}>
                {t("remove")}
              </Button>
              {details.status === "expired" ? (
                <Button onClick={onReconnect}>{t("reconnect")}</Button>
              ) : (
                <Button variant="outline" pending={checking} onClick={onCheck}>
                  {checking ? t("checking") : t("check")}
                </Button>
              )}
            </>
          ) : details?.mode === "server" && details.label === "numbers" ? (
            <>
              <Button variant="cancel" onClick={onClose}>
                {t("close")}
              </Button>
              <Button variant="outline" onClick={onOpenNumber}>
                {t("openNumber")}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={onClose}>
              {t("close")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Item size="row">
      <ItemContent>
        <ItemDescription>{label}</ItemDescription>
        <ItemTitle>{children}</ItemTitle>
      </ItemContent>
    </Item>
  )
}
