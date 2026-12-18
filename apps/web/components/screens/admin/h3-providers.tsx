"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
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
  /** `unchecked`: saved, but the provider could not be reached to check it. */
  status: "working" | "rejected" | "missing" | "checking" | "unchecked"
  /** The jobs that use it. */
  usedFor: readonly ModuleId[]
  lastCheck?: string
}

/** `provider`: a provider's id, or `default` for Eve's own models. */
export type Routing = { job: ModuleId | "fallback"; provider: string }

export type ProvidersNotice = {
  kind: "rejected" | "saved" | "unreachable"
  provider: string
}

/** How the deployment reaches Eve's own models (T-22): the provider it answers through, and the ones passed over. */
export type DeploymentStatus = {
  provider: DeploymentProvider | null
  skipped: readonly {
    provider: DeploymentProvider
    reason: "missing" | "refused"
  }[]
}
export type DeploymentProvider = "anthropic" | "gateway" | "opencode-go"

export function ProvidersView({
  providers,
  routing,
  deployment,
  notice,
  failure,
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
  /** Shown only when Eve's own models fell back or can't answer. */
  deployment?: DeploymentStatus | null
  notice?: ProvidersNotice
  /** A message key (Screens.H3.errors) when a change did not go through. */
  failure?: string | null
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
  const nameOf = (id: string) =>
    id === "default"
      ? t("defaultProvider")
      : (providers.find((p) => p.id === id)?.name ?? id)
  // Where a job goes when its provider fails: the fallback's provider while it works, else Eve's own models.
  const fallbackRoute = routing.find((route) => route.job === "fallback")
  const fallback =
    fallbackRoute &&
    working.some(
      (p) => p.id === fallbackRoute.provider && p.id !== notice?.provider
    )
      ? nameOf(fallbackRoute.provider)
      : t("defaultProvider")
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
        onAdd && (
          <Button onClick={onAdd}>
            <Icon name="plus" />
            {t("add")}
          </Button>
        )
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <div className="grid gap-4">
          <DeploymentNotice status={deployment} />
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
        </div>
      ) : (
        <div className="grid gap-4">
          <DeploymentNotice status={deployment} />
          {notice?.kind === "rejected" && (
            <Notice
              tone="destructive"
              icon="circle-alert"
              title={t("rejectedTitle", { name: nameOf(notice.provider) })}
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
              {t("rejectedDescription", { fallback })}
            </Notice>
          )}
          {notice?.kind === "saved" && (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("savedTitle", { name: nameOf(notice.provider) })}
            >
              {t("savedDescription")}
            </Notice>
          )}
          {notice?.kind === "unreachable" && (
            <Notice
              icon="circle-help"
              title={t("unreachableTitle", { name: nameOf(notice.provider) })}
            >
              {t("unreachableDescription", { name: nameOf(notice.provider) })}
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
                <Item key={p.id} size="row" nowrap>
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
                options: [
                  ...working.map((p) => ({ value: p.id, label: p.name })),
                  { value: "default", label: t("defaultProvider") },
                ],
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

/**
 * Where Eve's own models answer from, said only when it matters: a key on the server was refused and Eve moved on to
 * the next provider (`warning`), or no provider can answer at all (`destructive`). A provider left without a key is a
 * choice of whoever runs the app, so on its own it says nothing.
 */
function DeploymentNotice({ status }: { status?: DeploymentStatus | null }) {
  const t = useTranslations("Screens.H3.deployment")
  if (!status) return null
  const refused = status.skipped.filter((s) => s.reason === "refused")
  if (status.provider && refused.length === 0) return null
  const why = status.skipped
    .map((s) => t(s.reason, { name: t(`names.${s.provider}`) }))
    .join(" ")
  if (!status.provider)
    return (
      <Notice tone="destructive" icon="circle-alert" title={t("noneTitle")}>
        {why ? t("noneDescription", { why }) : t("noneEmpty")}
      </Notice>
    )
  return (
    <Notice
      tone="warning"
      icon="triangle-alert"
      title={t("fallbackTitle", { name: t(`names.${status.provider}`) })}
    >
      {t("fallbackDescription", { why })}
    </Notice>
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
  if (status === "unchecked") return <Badge variant="solid">{t(status)}</Badge>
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

/**
 * Add a provider's key, or replace one: the provider (fixed when replacing) and the key, typed once into a password
 * field. The key is checked as soon as it is saved; a key the form refuses says why under the field.
 */
export function ProviderKeyDialog({
  open,
  providers,
  provider,
  onClose,
  onSave,
}: {
  open: boolean
  /** The providers that can be added: id and name. */
  providers: readonly { id: string; name: string }[]
  /** Replacing this provider's key; undefined: adding one. */
  provider?: { id: string; name: string }
  onClose: () => void
  onSave: (
    provider: string,
    key: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H3")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {provider
              ? t("replaceTitle", { name: provider.name })
              : t("addTitle")}
          </DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>
        {open && (
          <KeyForm
            providers={providers}
            provider={provider}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

const KEY_ERRORS = new Set(["empty", "tooLong"])

function KeyForm({
  providers,
  provider,
  onClose,
  onSave,
}: {
  providers: readonly { id: string; name: string }[]
  provider?: { id: string; name: string }
  onClose: () => void
  onSave: (
    provider: string,
    key: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H3")
  const [chosen, setChosen] = useState(provider?.id ?? providers[0]?.id ?? "")
  const [key, setKey] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const keyError = failure && KEY_ERRORS.has(failure)
  const items = providers.map((p) => ({ value: p.id, label: p.name }))
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        if (!key.trim()) return setFailure("empty")
        setFailure(null)
        startTransition(async () => {
          const result = await onSave(chosen, key)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !keyError && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        {!provider && (
          <Field>
            <FieldLabel id="provider-choice">{t("provider")}</FieldLabel>
            <Select
              items={items}
              value={chosen}
              onValueChange={(next) => next && setChosen(String(next))}
            >
              <SelectTrigger aria-labelledby="provider-choice">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <Field invalid={Boolean(keyError)}>
          <FieldLabel htmlFor="provider-key">{t("keyLabel")}</FieldLabel>
          <Input
            id="provider-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onValueChange={(value) => {
              setKey(value)
              setFailure(null)
            }}
          />
          {keyError ? (
            <FieldError>{t(`errors.${failure}`)}</FieldError>
          ) : (
            <FieldDescription>{t("keyHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("saveKey")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The shape of the loaded page: the head, the providers, the routing card. */
export function ProvidersSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <ListCardSkeleton rows={rows} cells={4} />
        <SettingsCardSkeleton rows={4} control="select" />
      </div>
    </ScreenPageSkeleton>
  )
}
