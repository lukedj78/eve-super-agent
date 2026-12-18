"use client"

import { Fragment, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardDescription,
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
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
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

/** What the add and edit dialog sends: the fact, and the channel it is for ("" for the whole workspace). */
export type TeamMemoryDraft = { text: string; channel: string }

type Result = { ok: true } | { ok: false; error: string }

export function TeamMemoryView({
  memories,
  total = memories.length,
  suggestions = [],
  filter = "all",
  deletingId,
  error,
  failure,
  readOnly = false,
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
  /** The facts the filter shows. */
  memories: readonly TeamMemory[]
  /** How many team facts the workspace has, whatever the filter. */
  total?: number
  suggestions?: readonly MemorySuggestion[]
  filter?: TeamMemoryFilter
  deletingId?: string
  error?: ScreenError
  /** A write that failed, by its key in Screens.F2.errors. */
  failure?: string | null
  /** A member who is not an admin reads the list: no add, edit, delete or review. */
  readOnly?: boolean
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
  const empty = total === 0 && suggestions.length === 0 && !error
  const deleting = memories.find((memory) => memory.id === deletingId)
  const add = readOnly ? undefined : (
    <Button onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
    </Button>
  )
  const menu = (memory: TeamMemory) =>
    readOnly ? null : (
      <RowMenu memory={memory} onEdit={onEdit} onDelete={onDelete} />
    )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={empty || error ? undefined : add}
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
          description={t(readOnly ? "emptyReadOnly" : "emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid gap-6">
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          {suggestions.length > 0 && !readOnly && (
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
          {memories.length === 0 && (
            <ScreenEmpty
              icon={filter === "channels" ? "message-square" : "globe"}
              title={t(`none.${filter}`)}
              description={t(
                readOnly ? "noneReadOnly" : `noneDescription.${filter}`
              )}
            />
          )}
          <Card
            size="sm"
            className={memories.length === 0 ? "hidden" : "max-md:hidden"}
          >
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("memory")}</TableHead>
                  <TableHead>{t("scope")}</TableHead>
                  <TableHead>{t("addedBy")}</TableHead>
                  <TableHead>{t("updated")}</TableHead>
                  {!readOnly && (
                    <TableHead>
                      <span className="sr-only">{t("actions")}</span>
                    </TableHead>
                  )}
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
                    {!readOnly && <TableCell>{menu(memory)}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card
            size="sm"
            className={memories.length === 0 ? "hidden" : "md:hidden"}
          >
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
                    {!readOnly && <ItemActions>{menu(memory)}</ItemActions>}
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

/**
 * Adds a team fact or changes one: the fact, and where it applies (the whole workspace, or one channel by its name).
 * `memory` null: closed; "new": adding.
 */
export function TeamMemoryDialog({
  memory,
  onClose,
  onSave,
}: {
  memory: TeamMemory | "new" | null
  onClose: () => void
  onSave: (draft: TeamMemoryDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F2")
  return (
    <Dialog open={memory !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="sm:max-w-md"
        initialFocus="textarea"
      >
        <DialogHeader>
          <DialogTitle>
            {memory === "new" ? t("addTitle") : t("editTitle")}
          </DialogTitle>
          <DialogDescription>{t("formDescription")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each time starts from the fact as it is. */}
        {memory && (
          <TeamMemoryForm
            memory={memory === "new" ? null : memory}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The errors shown under their own field; the rest go in an alert above the form. */
const FIELD_ERRORS = new Set(["text", "channel"])

function TeamMemoryForm({
  memory,
  onClose,
  onSave,
}: {
  memory: TeamMemory | null
  onClose: () => void
  onSave: (draft: TeamMemoryDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F2")
  const [text, setText] = useState(memory?.text ?? "")
  const [where, setWhere] = useState<"workspace" | "channel">(
    memory?.scope.kind ?? "workspace"
  )
  const [channel, setChannel] = useState(
    memory?.scope.kind === "channel" ? memory.scope.name.replace(/^#/, "") : ""
  )
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fieldError = (field: string) =>
    failure === field ? <FieldError>{t(`errors.${field}`)}</FieldError> : null
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (!text.trim()) return setFailure("text")
        if (where === "channel" && !channel.trim()) return setFailure("channel")
        startTransition(async () => {
          const result = await onSave({
            text,
            channel: where === "channel" ? channel : "",
          })
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !FIELD_ERRORS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
          </Alert>
        )}
        <Field invalid={failure === "text"}>
          <FieldLabel>{t("textLabel")}</FieldLabel>
          <Textarea
            name="text"
            value={text}
            rows={3}
            maxLength={500}
            onValueChange={setText}
          />
          <FieldDescription>{t("textHint")}</FieldDescription>
          {fieldError("text")}
        </Field>
        <Field>
          <FieldLabel id="team-memory-scope">{t("scope")}</FieldLabel>
          <SegmentedControl
            aria-labelledby="team-memory-scope"
            value={where}
            onValueChange={(next) =>
              next && setWhere(next as "workspace" | "channel")
            }
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="workspace">
              {t("wholeWorkspace")}
            </SegmentedControlItem>
            <SegmentedControlItem value="channel">
              {t("oneChannel")}
            </SegmentedControlItem>
          </SegmentedControl>
        </Field>
        {where === "channel" && (
          <Field invalid={failure === "channel"}>
            <FieldLabel>{t("channelLabel")}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>#</InputGroupAddon>
              <InputGroupInput
                name="channel"
                value={channel}
                maxLength={80}
                placeholder={t("channelPlaceholder")}
                onValueChange={(next) => setChannel(next.replace(/^#/, ""))}
              />
            </InputGroup>
            {fieldError("channel")}
          </Field>
        )}
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {memory ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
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
