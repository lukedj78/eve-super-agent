"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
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
import {
  AuthorLabel,
  ConfirmDialog,
  RowsCardSkeleton,
  type Author,
} from "./memory-parts"

// F2 · Team and channel memory (/settings/team-memory, admins): the facts every member's Eve knows, for the whole
// workspace or for one channel. Ours: T7 and T9 keep channel memory with no viewer at all. We add the list with its
// scope and author, editing and forgetting with a confirmation, and a review step: what Eve heard in a channel
// becomes team memory only when an admin keeps it.

export type TeamMemory = {
  id: string
  text: string
  /** The whole workspace, or one channel by its name ("#support"). */
  scope: { kind: "workspace" } | { kind: "channel"; name: string }
  author: Author
  updated: string
}

/** A fact Eve heard in a channel and proposes to keep. */
export type MemorySuggestion = {
  id: string
  text: string
  channel: string
  heard: string
}

export type TeamMemoryFilter = "all" | "workspace" | "channels"

export function TeamMemoryView({
  memories,
  suggestions = [],
  filter = "all",
  deletingId,
  error,
  onFilterChange,
  onAdd,
  onEdit,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
  onKeep,
  onDiscard,
  onRetry,
}: {
  memories: readonly TeamMemory[]
  suggestions?: readonly MemorySuggestion[]
  filter?: TeamMemoryFilter
  deletingId?: string
  error?: ScreenError
  onFilterChange?: (filter: TeamMemoryFilter) => void
  onAdd?: () => void
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
  onConfirmDelete?: (id: string) => void
  onCancelDelete?: () => void
  onKeep?: (id: string) => void
  onDiscard?: (id: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F2")
  const empty = memories.length === 0 && suggestions.length === 0 && !error
  const deleting = memories.find((memory) => memory.id === deletingId)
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
          icon="users"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid gap-6">
          {suggestions.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>
                  {t("reviewTitle", { count: suggestions.length })}
                </CardTitle>
                <CardDescription>{t("reviewDescription")}</CardDescription>
              </CardHeader>
              <ItemGroup bleed>
                {suggestions.map((suggestion, index) => (
                  <Fragment key={suggestion.id}>
                    {index > 0 && <ItemSeparator />}
                    <Item size="row">
                      <ItemContent>
                        <ItemTitle>{suggestion.text}</ItemTitle>
                        <ItemDescription>
                          {t("heard", {
                            channel: suggestion.channel,
                            date: suggestion.heard,
                          })}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDiscard?.(suggestion.id)}
                        >
                          {t("discard")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onKeep?.(suggestion.id)}
                        >
                          <Icon name="check" />
                          {t("keep")}
                        </Button>
                      </ItemActions>
                    </Item>
                  </Fragment>
                ))}
              </ItemGroup>
            </Card>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as TeamMemoryFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="workspace">
                {t("workspace")}
              </SegmentedControlItem>
              <SegmentedControlItem value="channels">
                {t("channels")}
              </SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: memories.length })}
            </span>
          </div>
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("memory")}</TableHead>
                  <TableHead>{t("scope")}</TableHead>
                  <TableHead>{t("addedBy")}</TableHead>
                  <TableHead>{t("updated")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {memories.map((memory) => (
                  <TableRow key={memory.id}>
                    <TableCell ink>{memory.text}</TableCell>
                    <TableCell>
                      <Scope scope={memory.scope} />
                    </TableCell>
                    <TableCell>
                      <AuthorLabel author={memory.author} />
                    </TableCell>
                    <TableCell>{memory.updated}</TableCell>
                    <TableCell>
                      <RowMenu
                        memory={memory}
                        onEdit={onEdit}
                        onDelete={onDelete}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {memories.map((memory, index) => (
                <Fragment key={memory.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item size="row" nowrap>
                    <ItemContent>
                      <ItemTitle>{memory.text}</ItemTitle>
                      <ItemDescription>
                        {memory.scope.kind === "workspace"
                          ? t("workspace")
                          : memory.scope.name}{" "}
                        · {memory.author.name} · {memory.updated}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <RowMenu
                        memory={memory}
                        onEdit={onEdit}
                        onDelete={onDelete}
                      />
                    </ItemActions>
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        destructive
        title={t("deleteTitle")}
        description={
          deleting?.scope.kind === "channel"
            ? t("deleteChannel", { channel: deleting.scope.name })
            : t("deleteWorkspace")
        }
        confirmLabel={t("deleteConfirm")}
        cancelLabel={t("cancel")}
        onConfirm={() => deleting && onConfirmDelete?.(deleting.id)}
        onOpenChange={(open) => !open && onCancelDelete?.()}
      />
    </ScreenPage>
  )
}

function Scope({ scope }: { scope: TeamMemory["scope"] }) {
  const t = useTranslations("Screens.F2")
  return scope.kind === "workspace" ? (
    <Badge variant="info">
      <Icon name="globe" />
      {t("workspace")}
    </Badge>
  ) : (
    <Badge variant="secondary">
      <Icon name="message-square" />
      {scope.name}
    </Badge>
  )
}

function RowMenu({
  memory,
  onEdit,
  onDelete,
}: {
  memory: TeamMemory
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
}) {
  const t = useTranslations("Screens.F2")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("menu", { text: memory.text })}
          />
        }
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onEdit?.(memory.id)}>
          <Icon name="pencil" />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem destructive onClick={() => onDelete?.(memory.id)}>
          <Icon name="trash" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The shape of the loaded page: the card to review, the filter, six rows of the table. */
export function TeamMemorySkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <RowsCardSkeleton rows={2} trailing="none" head />
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="pill" className="w-72" />
          <Skeleton shape="line" className="h-3.5 w-24 max-md:hidden" />
        </div>
        <RowsCardSkeleton rows={6} trailing="pill" />
      </div>
    </ScreenPageSkeleton>
  )
}
