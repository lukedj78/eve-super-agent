"use client"

import { useTranslations } from "next-intl"

import { Link } from "@/i18n/navigation"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"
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

// B17 · All conversations across channels, with usage (/chat/history). Every conversation the person had with Eve,
// on the web and in the channels (Slack, voice, phone, email), with how much each used. Follows T28 (the history as
// a page, with its channel and usage). Ours: the totals of the period on top, then one table to search and filter by
// channel; usage in tokens and an estimated cost, figures aligned; a long title is cut, not wrapped; on a phone the
// table becomes a list of rows with the same facts.

export type Channel = "web" | "slack" | "voice" | "phone" | "email"

export type ConversationRow = {
  id: string
  title: string
  channel: Channel
  person: string
  messages: number
  tokens: string
  cost: string
  last: string
}

export type ConversationTotals = {
  conversations: string
  messages: string
  tokens: string
  cost: string
}

const channelIcon: Record<Channel, IconName> = {
  web: "globe",
  slack: "message-square-text",
  voice: "mic",
  phone: "phone",
  email: "mail",
}

export function AllConversationsView({
  conversations,
  totals,
  channel = "all",
  query = "",
  exportHref,
  hrefOf,
  error,
  onRetry,
  onChannelChange,
  onQueryChange,
  onNewChat,
}: {
  conversations: readonly ConversationRow[]
  totals: ConversationTotals
  channel?: Channel | "all"
  /** The words the conversations are searched for, by title or person. */
  query?: string
  /** Where Export downloads the conversations as a CSV file. */
  exportHref?: string
  /** Where a conversation opens, when it can be opened on the web. */
  hrefOf?: (row: ConversationRow) => string | undefined
  error?: ScreenError
  onRetry?: () => void
  onChannelChange?: (channel: Channel | "all") => void
  onQueryChange?: (query: string) => void
  onNewChat?: () => void
}) {
  const t = useTranslations("Screens.B17")
  const words = query.trim().toLowerCase()
  const shown = words
    ? conversations.filter((row) =>
        `${row.title} ${row.person}`.toLowerCase().includes(words)
      )
    : conversations
  const empty =
    conversations.length === 0 && !error && !words && channel === "all"
  const channels = ["all", "web", "slack", "voice", "phone", "email"] as const
  const items = channels.map((value) => ({
    value,
    label: t(`channel.${value}`),
  }))
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        !empty &&
        !error && (
          <Button
            variant="outline"
            render={exportHref ? <a href={exportHref} download /> : undefined}
          >
            <Icon name="download" />
            {t("export")}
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
        <ScreenEmpty
          icon="message-square"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={onNewChat}>
              <Icon name="plus" />
              {t("newChat")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          <StatGroup
            aria-label={t("totals")}
            className="grid-cols-2 md:grid-cols-4"
          >
            <Stat size="sm">
              <StatLabel>{t("conversations")}</StatLabel>
              <StatValue>{totals.conversations}</StatValue>
            </Stat>
            <Stat size="sm">
              <StatLabel>{t("messages")}</StatLabel>
              <StatValue>{totals.messages}</StatValue>
            </Stat>
            <Stat size="sm">
              <StatLabel>{t("tokens")}</StatLabel>
              <StatValue>{totals.tokens}</StatValue>
            </Stat>
            <Stat size="sm">
              <StatLabel>{t("cost")}</StatLabel>
              <StatValue>{totals.cost}</StatValue>
            </Stat>
          </StatGroup>
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <InputGroup className="min-w-0 flex-[1_1_16rem]">
                <InputGroupInput
                  type="search"
                  aria-label={t("search")}
                  placeholder={t("search")}
                  value={query}
                  onValueChange={(next) => onQueryChange?.(next)}
                />
                <InputGroupAddon align="inline-start">
                  <Icon name="search" />
                </InputGroupAddon>
              </InputGroup>
              <Select
                items={items}
                value={channel}
                onValueChange={(next) =>
                  typeof next === "string" &&
                  onChannelChange?.(next as Channel | "all")
                }
              >
                <SelectTrigger
                  aria-label={t("channelLabel")}
                  className="w-auto min-w-40"
                >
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
            </div>
            {shown.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noMatch")}</p>
            ) : (
              <>
                <Table aria-label={t("title")} className="max-md:hidden">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("conversation")}</TableHead>
                      <TableHead>{t("channelLabel")}</TableHead>
                      <TableHead>{t("person")}</TableHead>
                      <TableHead numeric>{t("messages")}</TableHead>
                      <TableHead numeric>{t("tokens")}</TableHead>
                      <TableHead numeric>{t("cost")}</TableHead>
                      <TableHead>{t("last")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell ink>
                          {hrefOf?.(row) ? (
                            <Button
                              variant="link"
                              className="max-w-80"
                              render={<Link href={hrefOf(row)!} />}
                            >
                              <span className="min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap">
                                {row.title}
                              </span>
                            </Button>
                          ) : (
                            <span className="block max-w-80 truncate">
                              {row.title}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <ChannelBadge channel={row.channel} />
                        </TableCell>
                        <TableCell>{row.person}</TableCell>
                        <TableCell numeric>{row.messages}</TableCell>
                        <TableCell numeric>{row.tokens}</TableCell>
                        <TableCell numeric>{row.cost}</TableCell>
                        <TableCell>{row.last}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Card size="sm" className="md:hidden">
                  <ItemGroup bleed aria-label={t("title")}>
                    {shown.map((row) => (
                      <Item
                        key={row.id}
                        size="row"
                        render={
                          hrefOf?.(row) ? (
                            <Link href={hrefOf(row)!} />
                          ) : undefined
                        }
                      >
                        <ItemContent>
                          <ItemTitle>
                            <span className="min-w-0 truncate">
                              {row.title}
                            </span>
                          </ItemTitle>
                          <ItemDescription>
                            {row.tokens === t("none")
                              ? t("rowDetailNoUsage", {
                                  messages: row.messages,
                                  last: row.last,
                                })
                              : t("rowDetail", {
                                  messages: row.messages,
                                  tokens: row.tokens,
                                  last: row.last,
                                })}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <ChannelBadge channel={row.channel} />
                        </ItemActions>
                      </Item>
                    ))}
                  </ItemGroup>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function ChannelBadge({ channel }: { channel: Channel }) {
  const t = useTranslations("Screens.B17")
  return (
    <Badge variant="outline">
      <Icon name={channelIcon[channel]} />
      {t(`channel.${channel}`)}
    </Badge>
  )
}

/** The page while it loads: the head, the four totals, the search line and the rows of the table. */
export function AllConversationsSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="grid gap-2">
              <Skeleton shape="line" className="h-3.5 w-24" />
              <Skeleton shape="line" className="h-6 w-20" />
            </div>
          ))}
        </div>
        <div className="grid gap-4">
          <div className="flex gap-3">
            <Skeleton shape="field" className="flex-1" />
            <Skeleton shape="field" className="w-40" />
          </div>
          <Card size="sm">
            <ItemGroup bleed>
              {Array.from({ length: 7 }, (_, i) => (
                <Item key={i} size="row">
                  <ItemContent>
                    <div className="flex items-center gap-4">
                      <Skeleton shape="line" className="h-3.5 flex-[2]" />
                      <Skeleton
                        shape="pill"
                        className="h-5 w-16 max-md:hidden"
                      />
                      <Skeleton
                        shape="line"
                        className="h-3.5 flex-1 max-md:hidden"
                      />
                      <Skeleton
                        shape="line"
                        className="h-3.5 w-24 max-md:hidden"
                      />
                    </div>
                  </ItemContent>
                  <ItemActions>
                    <Skeleton shape="line" className="h-3.5 w-16" />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
