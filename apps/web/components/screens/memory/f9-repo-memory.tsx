"use client"

import { Fragment, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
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
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { RowsCardSkeleton, type Author } from "./memory-parts"

// F9 · Repository memory (/knowledge/repo): what was learned about each repository while working on it: how to
// build and test, the house style, how releases go, the traps. Follows T12 (software factory), whose "brain" keeps
// these notes per repository for the agent, with no page. Ours: the repositories by GitHub name, the notes of the one
// chosen, each with the pull request or run it came from, adding, editing and removing a note. Owners and admins
// write; everyone reads. Eve adding its own notes as it works is a separate step.

export type RepoNoteKind = "build" | "style" | "release" | "gotcha"

export type RepoNote = {
  id: string
  kind: RepoNoteKind
  text: string
  learned: string
  /** What taught it: a pull request or a run ("PR #412"); empty when a person wrote it down. */
  from: string
  author: Author
}

export type Repo = { id: string; name: string }

export type RepoNoteDraft = { kind: RepoNoteKind; text: string; source: string }

type Result = { ok: true } | { ok: false; error: string }

const KINDS: readonly RepoNoteKind[] = ["build", "style", "release", "gotcha"]

export function RepoMemoryView({
  repos,
  repoId,
  notes,
  readOnly = false,
  failure,
  error,
  onRepoChange,
  onAdd,
  onAddRepo,
  onEdit,
  onDelete,
  onRetry,
}: {
  repos: readonly Repo[]
  repoId: string
  /** The notes of the chosen repository. */
  notes: readonly RepoNote[]
  /** Members read the notes; only owners and admins change them. */
  readOnly?: boolean
  /** A change that did not go through: an `errors` key. */
  failure?: string | null
  error?: ScreenError
  onRepoChange?: (id: string) => void
  onAdd?: () => void
  onAddRepo?: () => void
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F9")
  const repo = repos.find((item) => item.id === repoId)
  const noRepos = repos.length === 0 && !error
  const empty = notes.length === 0 && !error
  const items = repos.map((item) => ({ value: item.id, label: item.name }))
  const addNote = (variant: "outline" | "default") => (
    <Button variant={variant} onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
    </Button>
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={readOnly || noRepos || empty ? undefined : addNote("default")}
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : noRepos ? (
        <ScreenEmpty
          icon="code-xml"
          title={t("noReposTitle")}
          description={
            readOnly ? t("noReposReadOnly") : t("noReposDescription")
          }
          action={
            readOnly ? undefined : (
              <Button onClick={onAddRepo}>
                <Icon name="plus" />
                {t("addRepo")}
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-full min-w-0 items-center gap-2 md:w-auto">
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
              {!readOnly && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("addRepo")}
                  onClick={onAddRepo}
                >
                  <Icon name="plus" />
                </Button>
              )}
            </div>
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
              description={
                readOnly ? t("emptyReadOnly") : t("emptyDescription")
              }
              action={readOnly ? undefined : addNote("outline")}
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
                            {note.from
                              ? t("learned", {
                                  date: note.learned,
                                  from: note.from,
                                  name: note.author.name,
                                })
                              : t("written", {
                                  date: note.learned,
                                  name: note.author.name,
                                })}
                          </span>
                        </ItemDescription>
                      </ItemContent>
                      {!readOnly && (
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
                      )}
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

/** Adds a note to the repository, or edits one (`note` given): its kind, what was learned, and where. */
export function RepoNoteDialog({
  open,
  repo,
  note,
  onClose,
  onSave,
}: {
  open: boolean
  repo: string
  note?: RepoNote
  onClose: () => void
  onSave: (draft: RepoNoteDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F9")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="sm:max-w-md"
        initialFocus="textarea"
      >
        <DialogHeader>
          <DialogTitle>{note ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>
            {t("noteDescription", { repo })}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <NoteForm
            key={note?.id ?? "new"}
            note={note}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

const NOTE_FIELDS = new Set(["text", "source"])

function NoteForm({
  note,
  onClose,
  onSave,
}: {
  note?: RepoNote
  onClose: () => void
  onSave: (draft: RepoNoteDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F9")
  const [kind, setKind] = useState<RepoNoteKind>(note?.kind ?? "build")
  const [text, setText] = useState(note?.text ?? "")
  const [source, setSource] = useState(note?.from ?? "")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const kinds = KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (!text.trim()) return setFailure("text")
        startTransition(async () => {
          const result = await onSave({ kind, text, source })
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !NOTE_FIELDS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={failure === "text"}>
          <FieldLabel htmlFor="repo-note-text">{t("textLabel")}</FieldLabel>
          <Textarea
            id="repo-note-text"
            value={text}
            rows={3}
            maxLength={280}
            placeholder={t("textPlaceholder")}
            onValueChange={(value) => {
              setText(value)
              setFailure(null)
            }}
          />
          {failure === "text" ? (
            <FieldError>{t("errors.text")}</FieldError>
          ) : (
            <FieldDescription>{t("textHint")}</FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel id="repo-note-kind">{t("kindLabel")}</FieldLabel>
          <Select
            items={kinds}
            value={kind}
            onValueChange={(next) => next && setKind(next as RepoNoteKind)}
          >
            <SelectTrigger aria-labelledby="repo-note-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field invalid={failure === "source"}>
          <FieldLabel htmlFor="repo-note-source">{t("sourceLabel")}</FieldLabel>
          <Input
            id="repo-note-source"
            autoComplete="off"
            maxLength={80}
            placeholder="PR #412"
            value={source}
            onValueChange={(value) => {
              setSource(value)
              setFailure(null)
            }}
          />
          {failure === "source" ? (
            <FieldError>{t("errors.source")}</FieldError>
          ) : (
            <FieldDescription>{t("sourceHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {note ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Adds a repository by its GitHub name, or its address. */
export function AddRepoDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (name: string) => Promise<Result>
}) {
  const t = useTranslations("Screens.F9")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("addRepo")}</DialogTitle>
          <DialogDescription>{t("addRepoDescription")}</DialogDescription>
        </DialogHeader>
        {open && <RepoForm onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  )
}

function RepoForm({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (name: string) => Promise<Result>
}) {
  const t = useTranslations("Screens.F9")
  const [name, setName] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fieldError = failure === "name" || failure === "duplicate"
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        if (!name.trim()) return setFailure("name")
        setFailure(null)
        startTransition(async () => {
          const result = await onSave(name)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !fieldError && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={fieldError}>
          <FieldLabel htmlFor="repo-name">{t("repo")}</FieldLabel>
          <Input
            id="repo-name"
            autoComplete="off"
            spellCheck={false}
            maxLength={200}
            placeholder="acme/web-app"
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {fieldError ? (
            <FieldError>{t(`errors.${failure}`)}</FieldError>
          ) : (
            <FieldDescription>{t("repoHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("addRepoConfirm")}
        </Button>
      </DialogFooter>
    </form>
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
