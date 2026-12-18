"use client"

import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Stat, StatLabel, StatValue } from "@eve-super-agent/ui/components/stat"
import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SkeletonCardHead, SkeletonRows } from "./skeleton-rows"

// G6 · Agent number (/settings/channels/number): the phone number people text or call to reach Eve, and the contact
// card to save it under a name. Follows T21's "Your agent's number" page (ready, unavailable, setup required, open
// iMessage). Ours: the contact card is shown as it will appear on the phone, the number's channels are switches
// (settings-list-01), and the two states without a number each say who acts next: try again later, or an admin.

export type AgentNumber = {
  number: string
  /** The person's own phone, recognised as them; empty until they add it in Agent context (G3). */
  yourPhone: string
  /** `email` is shown only when the deployment gives Eve an address. */
  card: { name: string; email?: string; organisation: string }
  texts: boolean
  calls: boolean
}

export type AgentNumberState = "ready" | "unavailable" | "setup-required"

export function AgentNumberView({
  state = "ready",
  agent,
  admin,
  copied,
  error,
  onOpenMessages,
  onCopy,
  onDownloadCard,
  onChannelsChange,
  onChangePhone,
  onTryAgain,
  onAskAdmin,
  onRetry,
}: {
  state?: AgentNumberState
  agent?: AgentNumber
  /** The person runs the workspace: setting the numbers up is theirs to do. */
  admin?: boolean
  /** The number was just copied. */
  copied?: boolean
  error?: ScreenError
  onOpenMessages?: () => void
  onCopy?: () => void
  onDownloadCard?: () => void
  onChannelsChange?: (channels: { texts: boolean; calls: boolean }) => void
  onChangePhone?: () => void
  /** Try again, or check again once the numbers are set up. */
  onTryAgain?: () => void
  onAskAdmin?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G6")
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : state === "unavailable" ? (
        <ScreenEmpty
          icon="phone"
          title={t("unavailableTitle")}
          description={t("unavailableDescription")}
          action={
            <Button variant="outline" onClick={onTryAgain}>
              <Icon name="refresh-cw" />
              {t("tryAgain")}
            </Button>
          }
        />
      ) : state === "setup-required" ? (
        <ScreenEmpty
          icon="settings"
          title={t("setupTitle")}
          description={
            admin ? t("setupDescriptionAdmin") : t("setupDescription")
          }
          action={
            admin ? (
              <Button variant="outline" onClick={onTryAgain}>
                <Icon name="refresh-cw" />
                {t("checkAgain")}
              </Button>
            ) : (
              <Button variant="outline" onClick={onAskAdmin}>
                <Icon name="mail" />
                {t("askAdmin")}
              </Button>
            )
          }
        />
      ) : agent ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <div className="grid gap-6">
            <Card size="sm">
              <CardContent>
                <div className="grid gap-3">
                  <Stat size="compact">
                    <StatLabel>{t("numberLabel")}</StatLabel>
                    <StatValue>{agent.number}</StatValue>
                  </Stat>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Badge variant="success">
                      <Icon name="circle-check" />
                      {t("ready")}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {agent.yourPhone
                        ? t("numberHint", { phone: agent.yourPhone })
                        : t("numberHintNoPhone")}
                    </span>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button onClick={onOpenMessages}>
                  <Icon name="message-square" />
                  {t("openMessages")}
                </Button>
                <Button variant="outline" onClick={onCopy}>
                  <Icon name={copied ? "check" : "copy"} />
                  {copied ? t("copied") : t("copy")}
                </Button>
              </CardFooter>
            </Card>
            <SettingsList
              title={t("channelsTitle")}
              density="compact"
              rows={[
                {
                  id: "texts",
                  label: t("texts"),
                  description: t("textsHint"),
                  control: {
                    type: "switch",
                    checked: agent.texts,
                    onChange: (texts) =>
                      onChannelsChange?.({ texts, calls: agent.calls }),
                  },
                },
                {
                  id: "calls",
                  label: t("calls"),
                  description: t("callsHint"),
                  control: {
                    type: "switch",
                    checked: agent.calls,
                    onChange: (calls) =>
                      onChannelsChange?.({ texts: agent.texts, calls }),
                  },
                },
                {
                  id: "phone",
                  label: t("yourPhone"),
                  description: agent.yourPhone || t("noPhone"),
                  control: {
                    type: "link",
                    label: agent.yourPhone ? t("changePhone") : t("addPhone"),
                    onClick: () => onChangePhone?.(),
                  },
                },
              ]}
            />
          </div>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("cardTitle")}</CardTitle>
              <CardDescription>{t("cardDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="flex items-center gap-3">
                  <Avatar size="xl" tone="muted" aria-hidden="true">
                    <AvatarFallback>
                      <Icon name="sparkles" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0">
                    <span className="truncate text-subheading">
                      {agent.card.name}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {agent.card.organisation}
                    </span>
                  </div>
                </div>
                <dl>
                  <dt>{t("mobile")}</dt>
                  <dd>{agent.number}</dd>
                  {agent.card.email && (
                    <>
                      <dt>{t("email")}</dt>
                      <dd className="break-all">{agent.card.email}</dd>
                    </>
                  )}
                </dl>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                variant="outline"
                onClick={onDownloadCard}
                className="w-full"
              >
                <Icon name="download" />
                {t("downloadCard")}
              </Button>
            </CardFooter>
          </Card>
        </div>
      ) : null}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the number's card and the channels on the left, the contact card on the right. */
export function AgentNumberSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="grid gap-6">
          <Card size="sm">
            <div className="grid gap-3">
              <div className="grid gap-1">
                <Skeleton shape="line" className="h-3 w-32" />
                <Skeleton shape="line" className="h-7 w-64 max-w-full" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton shape="pill" className="h-6 w-20" />
                <Skeleton shape="line" className="h-3.5 w-full max-w-sm" />
              </div>
            </div>
            <div className="flex gap-2 border-t border-border-muted pt-6">
              <Skeleton shape="field" className="w-36" />
              <Skeleton shape="field" className="w-32" />
            </div>
          </Card>
          <Card size="sm">
            <div className="flex h-5 items-center">
              <Skeleton shape="line" className="h-3.5 w-48" />
            </div>
            <SkeletonRows rows={3} media={false} control="switch" />
          </Card>
        </div>
        <Card size="sm">
          <SkeletonCardHead />
          <div className="flex items-center gap-3">
            <Skeleton shape="circle" className="size-14" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton shape="line" className="h-4 w-32" />
              <Skeleton shape="line" className="h-3.5 w-24" />
            </div>
          </div>
          <Skeleton shape="line" className="h-3.5 w-full" />
          <Skeleton shape="line" className="h-3.5 w-4/5" />
          <Skeleton shape="field" className="w-full" />
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
