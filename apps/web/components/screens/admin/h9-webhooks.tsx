"use client"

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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Icon } from "@eve-super-agent/ui/components/icon"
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
  /** A token just made: shown this once, whole, to copy. */
  newToken?: { endpoint: string; token: string }
  error?: ScreenError
  onCreate?: () => void
  onCopy?: (token: string) => void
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
                  <InputGroup className="max-w-xl">
                    <InputGroupInput
                      aria-label={t("token")}
                      readOnly
                      value={newToken.token}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        onClick={() => onCopy?.(newToken.token)}
                      >
                        <Icon name="copy" />
                        {t("copy")}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </span>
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
            </CardContent>
          </Card>
        </div>
      )}
    </ScreenPage>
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
