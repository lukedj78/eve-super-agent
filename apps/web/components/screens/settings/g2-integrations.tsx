"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"

import { ICONS } from "@/lib/integrations/icons"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SkeletonCardHead, SkeletonRows } from "./skeleton-rows"
import { confirmText } from "@/components/agent/confirm-text"

// G2 · Integrations (/settings/integrations): the services Eve works with, each one connected, tested and disconnected
// from its row. Follows T6's ConnectorCard (connect, test connection, disconnect with confirmation) and adds T28's
// Google Workspace (Gmail, Calendar, read-only Contacts). Ours: the services are rows in two cards (Google, then work
// tools) instead of a grid of tiles, the outcome of a test sits under its row, and the disconnect question says what
// stops (the scheduled tasks that post there pause).

export type IntegrationService =
  "gmail" | "calendar" | "contacts" | "github" | "slack" | "linear" | "notion"

export type Integration = {
  id: string
  service: IntegrationService
  group: "google" | "work"
  status: "connected" | "attention" | "available"
  /** The account or workspace it is connected to. */
  account?: string
  /** When the connection last answered, already written for people ("Checked today at 09:12"). */
  checked?: string
  readOnly?: boolean
  /** False when the server has no OAuth app for the service yet: it cannot be connected here. */
  configured?: boolean
}

/** How the last connection went, back from the service's page. */
export type IntegrationNotice = {
  kind: "connected" | "denied" | "failed" | "notConfigured"
  service: IntegrationService
}

/** The outcome of Test connection, shown under its row. */
export type IntegrationTest = {
  id: string
  outcome: "passed" | "failed"
  detail: string
}

export function IntegrationsView({
  integrations,
  test,
  testing,
  disconnecting,
  notice,
  failure,
  error,
  onConnect,
  onTest,
  onDisconnect,
  onConfirmDisconnect,
  onCancelDisconnect,
  onRetry,
}: {
  integrations: readonly Integration[]
  /** The last test's outcome. */
  test?: IntegrationTest
  /** The id of the connection being tested now. */
  testing?: string
  /** The id of the connection whose disconnect question is open; `pausing` is what stops with it. */
  disconnecting?: { id: string; pausing: number }
  notice?: IntegrationNotice
  /** A message key (Screens.G2.errors) when a test or a disconnect did not go through. */
  failure?: string | null
  error?: ScreenError
  onConnect?: (id: string) => void
  onTest?: (id: string) => void
  onDisconnect?: (id: string) => void
  onConfirmDisconnect?: (id: string) => void
  onCancelDisconnect?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G2")
  const nothingConnected =
    !error && integrations.every((item) => item.status === "available")
  const google = integrations.filter((item) => item.group === "google")
  const firstGoogle = google.find((item) => item.configured !== false)
  const work = integrations.filter((item) => item.group === "work")
  const closing = disconnecting
    ? integrations.find((item) => item.id === disconnecting.id)
    : undefined
  const rowProps = { test, testing, onConnect, onTest, onDisconnect }
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-6">
          {notice && <ConnectNotice notice={notice} />}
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
          {nothingConnected && (
            <ScreenEmpty
              icon="plug-zap"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                firstGoogle && (
                  <Button onClick={() => onConnect?.(firstGoogle.id)}>
                    <Icon name="mail" />
                    {t("emptyAction")}
                  </Button>
                )
              }
            />
          )}
          <ServiceCard
            title={t("google")}
            description={t("googleDescription")}
            items={google}
            {...rowProps}
          />
          <ServiceCard
            title={t("work")}
            description={t("workDescription")}
            items={work}
            {...rowProps}
          />
        </div>
      )}
      {closing && disconnecting && (
        <AlertDialog
          open
          onOpenChange={(open) => !open && onCancelDisconnect?.()}
        >
          <AlertDialogContent variant="destructive">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("disconnectTitle", {
                  service: t(`service.${closing.service}.name`),
                })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t(`service.${closing.service}.stops`, {
                  account: closing.account ?? "",
                })}{" "}
                {t("disconnectPausing", { count: disconnecting.pausing })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                data-agent-confirm={confirmText(
                  t("disconnectTitle", {
                    service: t(`service.${closing.service}.name`),
                  })
                )}
                variant="destructive"
                onClick={() => onConfirmDisconnect?.(closing.id)}
              >
                {t("disconnect")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </ScreenPage>
  )
}

type RowProps = {
  test?: IntegrationTest
  testing?: string
  onConnect?: (id: string) => void
  onTest?: (id: string) => void
  onDisconnect?: (id: string) => void
}

function ServiceCard({
  title,
  description,
  items,
  ...row
}: RowProps & {
  title: string
  description: string
  items: readonly Integration[]
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup bleed>
          {items.map((item, index) => (
            <Fragment key={item.id}>
              {index > 0 && <ItemSeparator />}
              <ServiceRow item={item} {...row} />
            </Fragment>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}

function ServiceRow({
  item,
  test,
  testing,
  onConnect,
  onTest,
  onDisconnect,
}: RowProps & { item: Integration }) {
  const t = useTranslations("Screens.G2")
  const outcome = test?.id === item.id ? test : undefined
  const name = t(`service.${item.service}.name`)
  return (
    <Item size="sm">
      <ItemMedia variant="icon">
        <Icon name={ICONS[item.service]} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="flex-wrap">
          {name}
          <Status item={item} />
        </ItemTitle>
        <ItemDescription>
          {item.status === "available" ? (
            item.configured === false ? (
              t("notConfigured")
            ) : (
              t(`service.${item.service}.does`)
            )
          ) : (
            <>
              <span className="break-all">{item.account}</span>
              {item.checked && <> · {item.checked}</>}
            </>
          )}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {item.status === "available" ? (
          item.configured !== false && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onConnect?.(item.id)}
            >
              <Icon name="plus" />
              {t("connect")}
            </Button>
          )
        ) : (
          <>
            {item.status === "attention" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onConnect?.(item.id)}
              >
                <Icon name="refresh-cw" />
                {t("reconnect")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                pending={testing === item.id}
                onClick={() => onTest?.(item.id)}
              >
                {t("test")}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("disconnectNamed", { service: name })}
              onClick={() => onDisconnect?.(item.id)}
            >
              {t("disconnect")}
            </Button>
          </>
        )}
      </ItemActions>
      {outcome && (
        <ItemFooter>
          <Alert
            inset
            live
            variant={outcome.outcome === "passed" ? "success" : "destructive"}
            className="w-full"
          >
            <Icon
              name={
                outcome.outcome === "passed" ? "circle-check" : "circle-alert"
              }
            />
            <AlertTitle>
              {outcome.outcome === "passed" ? t("testPassed") : t("testFailed")}
            </AlertTitle>
            <AlertDescription>{outcome.detail}</AlertDescription>
          </Alert>
        </ItemFooter>
      )}
    </Item>
  )
}

function ConnectNotice({ notice }: { notice: IntegrationNotice }) {
  const t = useTranslations("Screens.G2")
  const service = t(`service.${notice.service}.name`)
  const done = notice.kind === "connected"
  return (
    <Alert
      variant={done ? "success" : "destructive"}
      appearance="soft-tone"
      live
    >
      <Icon name={done ? "circle-check" : "circle-alert"} />
      <AlertTitle>
        {done
          ? t("notice.connectedTitle", { service })
          : t("notice.notConnectedTitle", { service })}
      </AlertTitle>
      <AlertDescription>
        {t(`notice.${notice.kind}`, { service })}
      </AlertDescription>
    </Alert>
  )
}

function Status({ item }: { item: Integration }) {
  const t = useTranslations("Screens.G2")
  if (item.status === "available") return null
  if (item.status === "attention")
    return <Badge variant="destructive">{t("state.attention")}</Badge>
  return (
    <>
      <Badge variant="success">{t("state.connected")}</Badge>
      {item.readOnly && <Badge variant="secondary">{t("readOnly")}</Badge>}
    </>
  )
}

/** The shape of the loaded page: the head, then the two cards with their rows (three, then four). */
export function IntegrationsSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-6">
        {[3, 4].map((rows) => (
          <Card key={rows} size="sm">
            <SkeletonCardHead />
            <SkeletonRows rows={rows} actions={2} />
          </Card>
        ))}
      </div>
    </ScreenPageSkeleton>
  )
}
