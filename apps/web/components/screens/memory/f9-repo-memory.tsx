"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { RowsCardSkeleton, type Author } from "./memory-parts"

// F9 · Repository memory (/knowledge/repo): what the factory (E5) learned about each repository while it worked
// on it: how to build and test, the house style, how releases go, the traps. Follows T12 (software factory), whose
// "brain" keeps these notes per repository for the agent, with no page. Ours: the notes by repository, each with
// the pull request or run it came from, editing and removing a wrong one, and a way to onboard a repository the
// factory has not met yet.

export type RepoNoteKind = "build" | "style" | "release" | "gotcha"

export type RepoNote = {
  id: string
  kind: RepoNoteKind
  text: string
  learned: string
  /** What taught it: a pull request or a run ("PR #412"). */
  from: string
  author: Author
}

export type Repo = { id: string; name: string }

export function RepoMemoryView({
  repos,
  repoId,
  notes,
  error,
  onRepoChange,
  onAdd,
  onOnboard,
  onEdit,
  onDelete,
  onRetry,
}: {
  repos: readonly Repo[]
  repoId: string
  /** The notes of the chosen repository; empty when the factory has not onboarded it. */
  notes: readonly RepoNote[]
  error?: ScreenError
  onRepoChange?: (id: string) => void
  onAdd?: () => void
  onOnboard?: (id: string) => void
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F9")
  const repo = repos.find((item) => item.id === repoId)
  const empty = notes.length === 0 && !error
  const items = repos.map((item) => ({ value: item.id, label: item.name }))
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        empty ? undefined : (
          <Button variant="outline" onClick={onAdd}>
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
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Select
              items={items}
              value={repoId}
              onValueChange={(next) => next && onRepoChange?.(String(next))}
            >
              <SelectTrigger
                aria-label={t("repo")}
                className="w-full min-w-0 md:w-72"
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
            {!empty && (
              <span className="text-sm text-muted-foreground">
                {t("count", { count: notes.length })}
              </span>
            )}
          </div>
          {empty ? (
            <ScreenEmpty
              icon="layers"
              title={t("emptyTitle", { repo: repo?.name ?? "" })}
              description={t("emptyDescription")}
              action={
                <Button onClick={() => onOnboard?.(repoId)}>
                  <Icon name="plus" />
                  {t("onboard")}
                </Button>
              }
            />
          ) : (
            <Card size="sm">
              <ItemGroup bleed>
                {notes.map((note, index) => (
                  <Fragment key={note.id}>
                    {index > 0 && <ItemSeparator />}
                    <Item size="row" nowrap>
                      <ItemContent>
                        <ItemTitle>{note.text}</ItemTitle>
                        <ItemDescription>
                          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Kind kind={note.kind} />
                            {t("learned", {
                              date: note.learned,
                              from: note.from,
                              name: note.author.name,
                            })}
                          </span>
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("editLabel", { text: note.text })}
                          onClick={() => onEdit?.(note.id)}
                        >
                          <Icon name="pencil" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("deleteLabel", { text: note.text })}
                          onClick={() => onDelete?.(note.id)}
                        >
                          <Icon name="trash" />
                        </Button>
                      </ItemActions>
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

function Kind({ kind }: { kind: RepoNoteKind }) {
  const t = useTranslations("Screens.F9")
  const variant =
    kind === "build"
      ? "info"
      : kind === "style"
        ? "violet"
        : kind === "gotcha"
          ? "warning"
          : "secondary"
  return (
    <Badge variant={variant} size="sm">
      {t(`kind.${kind}`)}
    </Badge>
  )
}

/** The shape of the loaded page: the repository picker, then seven notes. */
export function RepoMemorySkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="field" className="w-full md:w-72" />
          <Skeleton shape="line" className="h-3.5 w-20 max-md:hidden" />
        </div>
        <RowsCardSkeleton rows={7} trailing="actions" />
      </div>
    </ScreenPageSkeleton>
  )
}
