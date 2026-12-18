"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ListCardSkeleton, Notice, SettingsCardSkeleton } from "./admin-parts"
import type { ModuleId } from "./h2-capabilities"

// H3 · Model providers (/admin/providers): the providers Eve's models come from, whether each key works, and which
// provider each job uses. A key is never shown, not even in part: the page says only that one is saved, by whom and
// when, and whether the last check passed. Ours (owner request): the templates read one key from the environment and
// have no page. A rejected key gets a notice with the way to fix it; a key being checked shows on its row.

export type Provider = {
  id: string
  name: string
  key: "saved" | "missing"
  /** Who saved the key, and when. */
  savedBy?: string
  savedOn?: string
  status: "working" | "rejected" | "missing" | "checking"
  /** The jobs that use it. */
  usedFor: readonly ModuleId[]
  lastCheck?: string
}

export type Routing = { job: ModuleId | "fallback"; provider: string }

export type ProvidersNotice = { kind: "rejected" | "saved"; provider: string }

export function ProvidersView({
  providers,
  routing,
  notice,
  error,
  onAdd,
  onReplaceKey,
  onCheck,
  onRemove,
  onRoute,
  onRetry,
}: {
  providers: readonly Provider[]
  routing: readonly Routing[]
  notice?: ProvidersNotice
  error?: ScreenError
  onAdd?: () => void
  onReplaceKey?: (id: string) => void
  onCheck?: (id: string) => void
  onRemove?: (id: string) => void
  onRoute?: (job: Routing["job"], provider: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H3")
  const modules = useTranslations("Screens.H2.modules")
  const empty = providers.length === 0 && !error
  const working = providers.filter((p) => p.status === "working")
  const jobName = (job: Routing["job"]) =>
    job === "fallback" ? t("fallback") : modules(`${job}.name`)
  const used = (p: Provider) =>
    p.usedFor.length
      ? p.usedFor.map((job) => modules(`${job}.name`)).join(", ")
      : t("unused")
  const keyLine = (p: Provider) =>
    p.key === "saved"
      ? t("keySaved", { who: p.savedBy ?? "", date: p.savedOn ?? "" })
      : t("keyMissing")
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onAdd}>
          <Icon name="plus" />
          {t("add")}
        </Button>
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="key"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onAdd}>
              <Icon name="plus" />
              {t("add")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {notice?.kind === "rejected" && (
            <Notice
              tone="destructive"
              icon="circle-alert"
              title={t("rejectedTitle", { name: notice.provider })}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onReplaceKey?.(notice.provider)}
                >
                  {t("replaceKey")}
                </Button>
              }
            >
              {t("rejectedDescription", { fallback: working[0]?.name ?? "" })}
            </Notice>
          )}
          {notice?.kind === "saved" && (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("savedTitle", { name: notice.provider })}
            >
              {t("savedDescription")}
            </Notice>
          )}
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("provider")}</TableHead>
                  <TableHead>{t("key")}</TableHead>
                  <TableHead>{t("usedFor")}</TableHead>
                  <TableHead>{t("lastCheck")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {providers.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell ink>{p.name}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {keyLine(p)}
                    </TableCell>
                    <TableCell>{used(p)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {p.lastCheck ?? t("never")}
                    </TableCell>
                    <TableCell>
                      <Status status={p.status} />
                    </TableCell>
                    <TableCell>
                      <RowMenu
                        provider={p}
                        onReplaceKey={onReplaceKey}
                        onCheck={onCheck}
                        onRemove={onRemove}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {providers.map((p) => (
                <Item key={p.id} size="row">
                  <ItemContent>
                    <ItemTitle>{p.name}</ItemTitle>
                    <ItemDescription>{keyLine(p)}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Status status={p.status} />
                    <RowMenu
                      provider={p}
                      onReplaceKey={onReplaceKey}
                      onCheck={onCheck}
                      onRemove={onRemove}
                    />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          <SettingsList
            title={t("routingTitle")}
            description={t("routingDescription")}
            density="compact"
            rows={routing.map((route) => ({
              id: route.job,
              label: jobName(route.job),
              description:
                route.job === "fallback" ? t("fallbackDescription") : undefined,
              control: {
                type: "select",
                value: route.provider,
                options: working.map((p) => ({ value: p.id, label: p.name })),
                confirm: t("routeConfirm", { job: jobName(route.job) }),
                onChange: (value) => onRoute?.(route.job, value),
              },
            }))}
          />
        </div>
      )}
    </ScreenPage>
  )
}

function Status({ status }: { status: Provider["status"] }) {
  const t = useTranslations("Screens.H3.state")
  if (status === "checking")
    return (
      <Badge variant="info">
        <Spinner />
        {t("checking")}
      </Badge>
    )
  const variant =
    status === "working"
      ? "success"
      : status === "rejected"
        ? "destructive"
        : "solid"
  return <Badge variant={variant}>{t(status)}</Badge>
}

function RowMenu({
  provider,
  onReplaceKey,
  onCheck,
  onRemove,
}: {
  provider: Provider
  onReplaceKey?: (id: string) => void
  onCheck?: (id: string) => void
  onRemove?: (id: string) => void
}) {
  const t = useTranslations("Screens.H3")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        variant="ghost"
        size="icon-sm"
        aria-label={t("menu", { name: provider.name })}
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onReplaceKey?.(provider.id)}>
          <DropdownMenuItemIcon>
            <Icon name="key" />
          </DropdownMenuItemIcon>
          {provider.key === "saved" ? t("replaceKey") : t("addKey")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onCheck?.(provider.id)}>
          <DropdownMenuItemIcon>
            <Icon name="refresh-cw" />
          </DropdownMenuItemIcon>
          {t("checkNow")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onRemove?.(provider.id)}
        >
          <DropdownMenuItemIcon>
            <Icon name="trash" />
          </DropdownMenuItemIcon>
          {t("remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The shape of the loaded page: the head, five providers, the routing card. */
export function ProvidersSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <ListCardSkeleton rows={5} cells={4} />
        <SettingsCardSkeleton rows={4} control="select" />
      </div>
    </ScreenPageSkeleton>
  )
}
