"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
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
import { RowsCardSkeleton } from "./memory-parts"

// F6 · Company context sources and citations (/knowledge/sources, admins): the systems Eve reads company knowledge
// from (a Drive folder, a Notion space, the help centre, the website, channels), how fresh each one is and who may see
// what it holds, and the answers that cited them. Ours: T9 (Company Brain) cites its sources in Slack and has no page.
// We add the list with sync state and audience, the reconnect when a source stops answering, and recent citations so
// an admin sees what Eve quotes. Files people upload themselves are Documents (N1): this page only links there.

export type SourceKind =
  "drive" | "notion" | "helpdesk" | "website" | "channels"
export type SourceStatus = "synced" | "syncing" | "error" | "paused"

export type Source = {
  id: string
  name: string
  kind: SourceKind
  /** Where it is ("Shared drive › Handbook", "docs.northwind.example"). */
  location: string
  items?: number
  synced: string
  status: SourceStatus
  /** Who may see answers drawn from it ("Everyone", "Sales team"). */
  audience: string
}

export type Citation = {
  id: string
  quote: string
  source: string
  /** The place inside the source ("Refund policy, page 4"). */
  place: string
  askedBy: string
  when: string
}

const ICONS: Record<SourceKind, IconName> = {
  drive: "folder",
  notion: "book-open",
  helpdesk: "circle-help",
  website: "globe",
  channels: "message-square",
}

export function SourcesView({
  sources,
  citations = [],
  problem,
  error,
  onAdd,
  onReconnect,
  onOpenSource,
  onOpenDocuments,
  onRetry,
}: {
  sources: readonly Source[]
  citations?: readonly Citation[]
  /** A source that stopped answering: what happened, said once above the list. */
  problem?: { sourceId: string; message: string }
  error?: ScreenError
  onAdd?: () => void
  onReconnect?: (id: string) => void
  onOpenSource?: (id: string) => void
  onOpenDocuments?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F6")
  const empty = sources.length === 0 && !error
  const broken =
    problem && sources.find((source) => source.id === problem.sourceId)
  const add = (
    <Button onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
    </Button>
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={empty ? undefined : add}
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="plug-zap"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid gap-6">
          {broken && problem && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>
                {t("problemTitle", { name: broken.name })}
              </AlertTitle>
              <AlertDescription>{problem.message}</AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onReconnect?.(broken.id)}
                >
                  <Icon name="refresh-cw" />
                  {t("reconnect")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("source")}</TableHead>
                  <TableHead numeric>{t("items")}</TableHead>
                  <TableHead>{t("audience")}</TableHead>
                  <TableHead>{t("synced")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sources.map((source) => (
                  <TableRow key={source.id}>
                    <TableCell>
                      <Item
                        variant="bare"
                        className="text-start"
                        render={
                          <button
                            type="button"
                            onClick={() => onOpenSource?.(source.id)}
                          />
                        }
                      >
                        <ItemMedia variant="icon">
                          <Icon name={ICONS[source.kind]} />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>{source.name}</ItemTitle>
                          <ItemDescription>
                            {t(`kind.${source.kind}`)} · {source.location}
                          </ItemDescription>
                        </ItemContent>
                      </Item>
                    </TableCell>
                    <TableCell numeric>{source.items ?? "–"}</TableCell>
                    <TableCell>{source.audience}</TableCell>
                    <TableCell>{source.synced}</TableCell>
                    <TableCell>
                      <Status status={source.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {sources.map((source, index) => (
                <Fragment key={source.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item size="row" nowrap>
                    <ItemMedia variant="icon">
                      <Icon name={ICONS[source.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{source.name}</ItemTitle>
                      <ItemDescription>
                        {t("itemsCount", { count: source.items ?? 0 })} ·{" "}
                        {source.audience}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Status status={source.status} />
                    </ItemActions>
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
          <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            <span>{t("documentsNote")}</span>
            <Button variant="link" size="inline" onClick={onOpenDocuments}>
              {t("documentsLink")}
            </Button>
          </div>
          {citations.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("citationsTitle")}</CardTitle>
                <CardDescription>{t("citationsDescription")}</CardDescription>
                <CardAction>
                  <Badge variant="secondary">
                    {t("citationsCount", { count: citations.length })}
                  </Badge>
                </CardAction>
              </CardHeader>
              <ItemGroup bleed>
                {citations.map((citation, index) => (
                  <Fragment key={citation.id}>
                    {index > 0 && <ItemSeparator />}
                    <Item size="row">
                      <ItemMedia variant="icon">
                        <Icon name="file-text" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>“{citation.quote}”</ItemTitle>
                        <ItemDescription>
                          {citation.source} · {citation.place} ·{" "}
                          {t("askedBy", {
                            name: citation.askedBy,
                            when: citation.when,
                          })}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                  </Fragment>
                ))}
              </ItemGroup>
            </Card>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function Status({ status }: { status: SourceStatus }) {
  const t = useTranslations("Screens.F6")
  const variant =
    status === "synced"
      ? "success"
      : status === "syncing"
        ? "info"
        : status === "error"
          ? "destructive"
          : "secondary"
  return (
    <Badge variant={variant}>
      {status === "syncing" && <Icon name="loader-circle" />}
      {t(`state.${status}`)}
    </Badge>
  )
}

/** The shape of the loaded page: the table of sources, the line to Documents, the card of citations. */
export function SourcesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <RowsCardSkeleton rows={6} trailing="pill" />
        <Skeleton shape="line" className="h-3.5 w-80 max-w-full" />
        <RowsCardSkeleton rows={4} trailing="none" head />
      </div>
    </ScreenPageSkeleton>
  )
}
