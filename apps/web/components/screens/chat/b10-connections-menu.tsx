"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@eve-super-agent/ui/components/popover"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Switch } from "@eve-super-agent/ui/components/switch"

import { Link } from "@/i18n/navigation"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  UserMessage,
} from "./conversation"

// B10 · Composer connections menu (US-8): from the composer, the person chooses which connected apps Eve may use in
// this chat, and connects one that is missing. Follows T2 (the sources toggle beside the field). Ours: the trigger
// says how many apps are on, each row says what the app gives Eve, an app not connected yet has Connect in its row
// instead of a switch, and the menu ends with the way to the Integrations page. With nothing connected the menu is
// one empty state with the first step.

export type ChatConnection = {
  id: string
  name: string
  detail: string
  icon: IconName
  state: "on" | "off" | "not-connected"
}

export type ConnectionsExchange = {
  question: string
  reply: readonly string[]
  draft: string
}

export function ConnectionsMenuView({
  exchange,
  connections,
  open = true,
  onToggle,
  onConnect,
  onManage,
}: {
  exchange: ConnectionsExchange
  connections: readonly ChatConnection[]
  open?: boolean
  onToggle?: (id: string, on: boolean) => void
  onConnect?: (id: string) => void
  onManage?: () => void
}) {
  return (
    <ConversationColumn
      composer={
        <ComposerShape
          value={exchange.draft}
          tools={
            <ConnectionsMenu
              connections={connections}
              open={open}
              onToggle={onToggle}
              onConnect={onConnect}
              onManage={onManage}
            />
          }
        />
      }
    >
      <UserMessage text={exchange.question} />
      <AssistantMessage text={exchange.reply} />
    </ConversationColumn>
  )
}

const linkTo = (href: string | undefined) =>
  href ? { render: <Link href={href} /> } : {}

/**
 * The menu alone, beside the board's composer and the chat's. `open` is the board's; the chat leaves it to the
 * trigger. `manageHref` makes Connect and Manage links to the Integrations page instead of callbacks.
 */
export function ConnectionsMenu({
  connections,
  open,
  onToggle,
  onConnect,
  onManage,
  manageHref,
  compact = false,
}: {
  connections: readonly ChatConnection[]
  open?: boolean | undefined
  onToggle?: ((id: string, on: boolean) => void) | undefined
  onConnect?: ((id: string) => void) | undefined
  onManage?: (() => void) | undefined
  manageHref?: string | undefined
  /** In the chat's one-line composer the trigger keeps only its icon and count on a phone. */
  compact?: boolean
}) {
  const t = useTranslations("Screens.B10")
  const on = connections.filter(
    (connection) => connection.state === "on"
  ).length
  return (
    <Popover {...(open === undefined ? {} : { open })}>
      <PopoverTrigger variant="ghost" size="sm">
        <Icon name="plug-zap" />
        {compact ? (
          <span className="max-sm:sr-only">{t("trigger")}</span>
        ) : (
          t("trigger")
        )}
        {on > 0 && (
          <Badge variant="secondary" size="sm">
            {on}
          </Badge>
        )}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-[min(360px,calc(100vw-2rem))]"
      >
        <PopoverHeader>
          <PopoverTitle>{t("title")}</PopoverTitle>
          <PopoverDescription>{t("description")}</PopoverDescription>
        </PopoverHeader>
        {connections.length === 0 ? (
          <Empty size="sm">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="plug-zap" />
              </EmptyMedia>
              <EmptyTitle render={<h3 />}>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                variant="outline"
                size="sm"
                onClick={onManage}
                {...linkTo(manageHref)}
              >
                <Icon name="plus" />
                {t("connectFirst")}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <div className="grid gap-3">
              {connections.map((connection) => (
                <Item key={connection.id} size="2xs" variant="bare">
                  <ItemMedia variant="icon">
                    <Icon name={connection.icon} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{connection.name}</ItemTitle>
                    <ItemDescription>
                      {connection.state === "not-connected"
                        ? t("notConnected")
                        : connection.detail}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    {connection.state === "not-connected" ? (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => onConnect?.(connection.id)}
                        {...linkTo(manageHref)}
                      >
                        {t("connect")}
                      </Button>
                    ) : (
                      <Switch
                        aria-label={t("use", { name: connection.name })}
                        checked={connection.state === "on"}
                        onCheckedChange={(checked) =>
                          onToggle?.(connection.id, checked)
                        }
                      />
                    )}
                  </ItemActions>
                </Item>
              ))}
            </div>
            <Separator />
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-start"
              onClick={onManage}
              {...linkTo(manageHref)}
            >
              <Icon name="settings" />
              {t("manage")}
            </Button>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
