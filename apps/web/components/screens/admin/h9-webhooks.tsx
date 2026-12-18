"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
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
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@eve-super-agent/ui/components/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ListCardSkeleton } from "./admin-parts"

// H9 · Webhook intake and tokens (/admin/webhooks): the addresses other systems call to start Eve's work (a deploy, a
// form, a monitor), each with its own token, what it starts and how its last deliveries went. A new token is shown
// once, to copy, then only its last four characters. Ours: T12 and T14 take one secret from the environment and have
// no page; here each endpoint has its token, which can be rotated or revoked on its own.

export type Webhook = {
  id: string
  name: string
  path: string
  /** The token's last four characters: the rest is never shown again. */
  tokenEnd: string
  starts: string
  lastDelivery?: string
  state: "active" | "paused" | "failing"
}

export type Delivery = {
  id: string
  when: string
  endpoint: string
  result: "delivered" | "rejected" | "ignored"
  note: string
}

export function WebhooksView({
  webhooks,
  deliveries,
  newToken,
  copied,
  failure,
  error,
  onCreate,
  onCopy,
  onRotate,
  onPause,
  onDelete,
  onRetry,
}: {
  webhooks: readonly Webhook[]
  deliveries: readonly Delivery[]
  /** A token just made: shown this once, whole, to copy, with the address it goes with. */
  newToken?: { endpoint: string; token: string; url: string }
  /** The value just copied, to say so on its button. */
  copied?: string
  /** A write that did not go through: a key of Screens.H9.errors. */
  failure?: string | null
  error?: ScreenError
  onCreate?: () => void
  onCopy?: (value: string) => void
  onRotate?: (id: string) => void
  onPause?: (id: string) => void
  onDelete?: (id: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H9")
  const empty = webhooks.length === 0 && !error
  const menu = (hook: Webhook) => (
    <RowMenu
      hook={hook}
      onRotate={onRotate}
      onPause={onPause}
      onDelete={onDelete}
    />
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onCreate}>
          <Icon name="plus" />
          {t("create")}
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
          icon="link"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onCreate}>
              <Icon name="plus" />
              {t("create")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {newToken && (
            <Alert variant="warning" live>
              <Icon name="key" />
              <AlertTitle>
                {t("tokenTitle", { endpoint: newToken.endpoint })}
              </AlertTitle>
              <AlertDescription>
                <span className="grid gap-3">
                  {t("tokenDescription")}
                  <CopyField
                    label={t("address")}
                    value={newToken.url}
                    copied={copied === newToken.url}
                    onCopy={onCopy}
                  />
                  <CopyField
                    label={t("token")}
                    value={newToken.token}
                    copied={copied === newToken.token}
                    onCopy={onCopy}
                  />
                  {t("tokenHow")}
                </span>
              </AlertDescription>
            </Alert>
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
                  <TableHead>{t("endpoint")}</TableHead>
                  <TableHead>{t("starts")}</TableHead>
                  <TableHead>{t("token")}</TableHead>
                  <TableHead>{t("last")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {webhooks.map((hook) => (
                  <TableRow key={hook.id}>
                    <TableCell ink>
                      <span className="grid">
                        {hook.name}
                        <span className="font-mono text-caption text-muted-foreground">
                          {hook.path}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>{hook.starts}</TableCell>
                    <TableCell mono>
                      {t("tokenEnd", { end: hook.tokenEnd })}
                    </TableCell>
                    <TableCell>{hook.lastDelivery ?? t("never")}</TableCell>
                    <TableCell>
                      <State state={hook.state} />
                    </TableCell>
                    <TableCell>{menu(hook)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {webhooks.map((hook) => (
                <Item key={hook.id} size="row">
                  <ItemContent>
                    <ItemTitle>{hook.name}</ItemTitle>
                    <ItemDescription>{hook.starts}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <State state={hook.state} />
                    {menu(hook)}
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("deliveries")}</CardTitle>
            </CardHeader>
            <CardContent>
              {deliveries.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("noDeliveries")}
                </p>
              ) : (
                <ItemGroup bleed>
                  {deliveries.map((delivery) => (
                    <Item key={delivery.id} size="row">
                      <ItemContent>
                        <ItemTitle>{delivery.note}</ItemTitle>
                        <ItemDescription>
                          {delivery.when} · {delivery.endpoint}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Badge
                          variant={
                            delivery.result === "delivered"
                              ? "success"
                              : delivery.result === "rejected"
                                ? "destructive"
                                : "solid"
                          }
                        >
                          {t(`result.${delivery.result}`)}
                        </Badge>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </ScreenPage>
  )
}

function CopyField({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string
  value: string
  copied?: boolean
  onCopy?: (value: string) => void
}) {
  const t = useTranslations("Screens.H9")
  return (
    <InputGroup className="max-w-xl">
      <InputGroupInput aria-label={label} readOnly value={value} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          aria-label={t("copyLabel", { label })}
          onClick={() => onCopy?.(value)}
        >
          <Icon name={copied ? "check" : "copy"} />
          {copied ? t("copied") : t("copy")}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

function State({ state }: { state: Webhook["state"] }) {
  const t = useTranslations("Screens.H9.state")
  const variant =
    state === "active"
      ? "success"
      : state === "failing"
        ? "destructive"
        : "solid"
  return <Badge variant={variant}>{t(state)}</Badge>
}

function RowMenu({
  hook,
  onRotate,
  onPause,
  onDelete,
}: {
  hook: Webhook
  onRotate?: (id: string) => void
  onPause?: (id: string) => void
  onDelete?: (id: string) => void
}) {
  const t = useTranslations("Screens.H9")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        variant="ghost"
        size="icon-sm"
        aria-label={t("menu", { name: hook.name })}
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onRotate?.(hook.id)}>
          <DropdownMenuItemIcon>
            <Icon name="refresh-cw" />
          </DropdownMenuItemIcon>
          {t("rotate")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPause?.(hook.id)}>
          <DropdownMenuItemIcon>
            <Icon name={hook.state === "paused" ? "play" : "pause"} />
          </DropdownMenuItemIcon>
          {hook.state === "paused" ? t("resume") : t("pause")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onDelete?.(hook.id)}
        >
          <DropdownMenuItemIcon>
            <Icon name="trash" />
          </DropdownMenuItemIcon>
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The shape of the loaded page: the head, the endpoints, the recent deliveries. */
export function WebhooksSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <ListCardSkeleton rows={4} cells={4} />
        <ListCardSkeleton rows={5} cells={1} />
      </div>
    </ScreenPageSkeleton>
  )
}

const FIELD_ERRORS = new Set(["name", "starts"])

/** New endpoint: its name and what it starts. The token comes after, on the page, once. */
export function WebhookDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (
    name: string,
    starts: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H9")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("createTitle")}</DialogTitle>
          <DialogDescription>{t("createDescription")}</DialogDescription>
        </DialogHeader>
        {open && <WebhookForm onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  )
}

function WebhookForm({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (
    name: string,
    starts: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H9")
  const [name, setName] = useState("")
  const [starts, setStarts] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        if (!name.trim()) return setFailure("name")
        if (!starts.trim()) return setFailure("starts")
        setFailure(null)
        startTransition(async () => {
          const result = await onSave(name, starts)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !FIELD_ERRORS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={failure === "name"}>
          <FieldLabel htmlFor="webhook-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="webhook-name"
            autoComplete="off"
            maxLength={80}
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {failure === "name" ? (
            <FieldError>{t("errors.name")}</FieldError>
          ) : (
            <FieldDescription>{t("nameHint")}</FieldDescription>
          )}
        </Field>
        <Field invalid={failure === "starts"}>
          <FieldLabel htmlFor="webhook-starts">{t("startsLabel")}</FieldLabel>
          <Textarea
            id="webhook-starts"
            rows={3}
            maxLength={500}
            value={starts}
            onValueChange={(value) => {
              setStarts(value)
              setFailure(null)
            }}
          />
          {failure === "starts" ? (
            <FieldError>{t("errors.starts")}</FieldError>
          ) : (
            <FieldDescription>{t("startsHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("createConfirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
