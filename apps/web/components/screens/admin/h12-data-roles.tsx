"use client"

import { useState, useTransition } from "react"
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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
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
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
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
import { ListCardSkeleton, Notice, Who } from "./admin-parts"
import { confirmText } from "@/components/agent/confirm-text"

// H12 · Data roles (/admin/data-roles): which of the workspace's data Eve may read for each person and in each Slack
// channel: all of it, only the records that belong to them, or none. Follows T15 (a role per person and per Slack
// channel, checked before any query); ours is the page that shows the grid and edits a row. Someone without a role
// gets only their own records, a channel without one nothing. Every change goes to the audit trail (H5).

export type DataAccess = "read" | "own" | "none"

/** The workspace's own data Eve reads, as `@eve-super-agent/db` names it. */
export type DataSource =
  "documents" | "wiki" | "library" | "tasks" | "team-memory"

export type DataRole = {
  id: string
  kind: "person" | "channel"
  name: string
  role: string
  access: Record<string, DataAccess>
}

export type DataRoleFilter = "people" | "channels"

export type DataRoleDraft = {
  kind: DataRole["kind"]
  subject: string
  role: string
  access: Record<string, DataAccess>
}

type Result = { ok: true } | { ok: false; error: string }

export function DataRolesView({
  sources,
  roles,
  filter = "people",
  error,
  saved,
  failure,
  onFilterChange,
  onEdit,
  onAdd,
  onRetry,
}: {
  sources: readonly DataSource[]
  roles: readonly DataRole[]
  filter?: DataRoleFilter
  error?: ScreenError
  /** What the last change did, in a sentence. */
  saved?: string
  /** A change that did not go through: an `errors` key. */
  failure?: string | null
  onFilterChange?: (filter: DataRoleFilter) => void
  onEdit?: (id: string) => void
  onAdd?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H12")
  const empty = roles.length === 0 && !error
  const shown = roles.filter((role) =>
    filter === "people" ? role.kind === "person" : role.kind === "channel"
  )
  const add = (
    <Button onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
    </Button>
  )
  return (
    <ScreenPage title={t("title")} description={t("description")} actions={add}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-4">
          {saved && (
            <Notice tone="success" icon="circle-check" title={t("savedTitle")}>
              {saved}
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
          {empty ? (
            <ScreenEmpty
              icon="database"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Button variant="outline" onClick={onAdd}>
                  <Icon name="plus" />
                  {t("add")}
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl
                  aria-label={t("filter")}
                  value={filter}
                  onValueChange={(next) =>
                    next && onFilterChange?.(next as DataRoleFilter)
                  }
                >
                  <SegmentedControlIndicator />
                  <SegmentedControlItem value="people">
                    {t("people")}
                  </SegmentedControlItem>
                  <SegmentedControlItem value="channels">
                    {t("channels")}
                  </SegmentedControlItem>
                </SegmentedControl>
                <span className="text-sm text-muted-foreground">
                  {t("count", { count: shown.length })}
                </span>
              </div>
              {shown.length === 0 ? (
                <ScreenEmpty
                  icon={filter === "people" ? "user" : "message-square-text"}
                  title={t(`noneShown.${filter}`)}
                  description={t(`noneShownDescription.${filter}`)}
                />
              ) : (
                <>
                  <Card size="sm" className="max-md:hidden">
                    <Table aria-label={t("title")} appearance="card">
                      <TableHeader>
                        <TableRow>
                          <TableHead>
                            {filter === "people" ? t("person") : t("channel")}
                          </TableHead>
                          <TableHead>{t("role")}</TableHead>
                          {sources.map((source) => (
                            <TableHead key={source}>
                              {t(`source.${source}`)}
                            </TableHead>
                          ))}
                          <TableHead>
                            <span className="sr-only">{t("edit")}</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.map((role) => (
                          <TableRow key={role.id}>
                            <TableCell ink>
                              <Who
                                name={role.name}
                                icon={
                                  role.kind === "channel"
                                    ? "message-square-text"
                                    : undefined
                                }
                              />
                            </TableCell>
                            <TableCell>{role.role}</TableCell>
                            {sources.map((source) => (
                              <TableCell key={source}>
                                <Access
                                  access={role.access[source] ?? "none"}
                                />
                              </TableCell>
                            ))}
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("editName", { name: role.name })}
                                onClick={() => onEdit?.(role.id)}
                              >
                                <Icon name="pencil" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                  <Card size="sm" className="md:hidden">
                    <ItemGroup bleed>
                      {shown.map((role) => (
                        <Item key={role.id} size="row">
                          <ItemContent>
                            <ItemTitle>{role.name}</ItemTitle>
                            <ItemDescription>
                              {role.role} ·{" "}
                              {t("reads", {
                                list:
                                  sources
                                    .filter(
                                      (source) =>
                                        (role.access[source] ?? "none") !==
                                        "none"
                                    )
                                    .map((source) =>
                                      role.access[source] === "own"
                                        ? t("ownOf", {
                                            name: t(`source.${source}`),
                                          })
                                        : t(`source.${source}`)
                                    )
                                    .join(", ") || t("nothing"),
                              })}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("editName", { name: role.name })}
                              onClick={() => onEdit?.(role.id)}
                            >
                              <Icon name="pencil" />
                            </Button>
                          </ItemActions>
                        </Item>
                      ))}
                    </ItemGroup>
                  </Card>
                </>
              )}
              <span className="text-sm text-muted-foreground">
                {t("footer")}
              </span>
            </>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function Access({ access }: { access: DataAccess }) {
  const t = useTranslations("Screens.H12.access")
  const variant =
    access === "read" ? "success" : access === "own" ? "info" : "solid"
  return <Badge variant={variant}>{t(access)}</Badge>
}

/**
 * Adds a data role, or edits one (`role` given): for whom (a person of the workspace without a role, or a Slack
 * channel by name), the role's name, and what Eve may read from each source. Editing can also take the role away.
 */
export function DataRoleDialog({
  open,
  sources,
  role,
  candidates,
  onClose,
  onSave,
  onRemove,
}: {
  open: boolean
  sources: readonly DataSource[]
  /** The role being edited; absent to add one. */
  role?: DataRole
  candidates: readonly { id: string; name: string }[]
  onClose: () => void
  onSave: (draft: DataRoleDraft) => Promise<Result>
  onRemove?: () => Promise<Result>
}) {
  const t = useTranslations("Screens.H12")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("closeDialog")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {role ? t("editTitle", { name: role.name }) : t("addTitle")}
          </DialogTitle>
          <DialogDescription>
            {role ? t("editDescription") : t("addDescription")}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <RoleForm
            key={role?.id ?? "new"}
            sources={sources}
            role={role}
            candidates={candidates}
            onClose={onClose}
            onSave={onSave}
            onRemove={onRemove}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

const DEFAULT_ACCESS: Record<DataRole["kind"], DataAccess> = {
  person: "own",
  channel: "none",
}

function RoleForm({
  sources,
  role,
  candidates,
  onClose,
  onSave,
  onRemove,
}: {
  sources: readonly DataSource[]
  role?: DataRole
  candidates: readonly { id: string; name: string }[]
  onClose: () => void
  onSave: (draft: DataRoleDraft) => Promise<Result>
  onRemove?: () => Promise<Result>
}) {
  const t = useTranslations("Screens.H12")
  const startKind: DataRole["kind"] =
    role?.kind ?? (candidates.length ? "person" : "channel")
  const [kind, setKind] = useState(startKind)
  const [person, setPerson] = useState(candidates[0]?.id ?? "")
  const [channel, setChannel] = useState("")
  const [name, setName] = useState(role?.role ?? "")
  const [access, setAccess] = useState<Record<string, DataAccess>>(
    () =>
      role?.access ??
      Object.fromEntries(
        sources.map((source) => [source, DEFAULT_ACCESS[startKind]])
      )
  )
  const [touched, setTouched] = useState(Boolean(role))
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const people = candidates.map((c) => ({ value: c.id, label: c.name }))
  const levels = (["read", "own", "none"] as const).map((value) => ({
    value,
    label: t(`access.${value}`),
  }))
  const subjectError = failure === "subject" || failure === "duplicate"
  const noOne = !role && kind === "person" && !candidates.length
  const pickKind = (next: DataRole["kind"]) => {
    setKind(next)
    setFailure(null)
    // Until the person changes a level, the levels follow the careful default of the kind picked.
    if (!touched)
      setAccess(
        Object.fromEntries(
          sources.map((source) => [source, DEFAULT_ACCESS[next]])
        )
      )
  }
  const run = (write: () => Promise<Result>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await write()
      if (!result.ok) return setFailure(result.error)
      onClose()
    })
  }
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || noOne) return
        if (!role && kind === "channel" && !channel.trim())
          return setFailure("subject")
        if (!name.trim()) return setFailure("role")
        run(() =>
          onSave({
            kind,
            subject: kind === "person" ? person : channel,
            role: name,
            access,
          })
        )
      }}
    >
      <FieldGroup>
        {failure && !["subject", "duplicate", "role"].includes(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        {!role && (
          <Field>
            <FieldLabel id="data-role-kind">{t("forLabel")}</FieldLabel>
            <SegmentedControl
              aria-labelledby="data-role-kind"
              value={kind}
              onValueChange={(next) =>
                next && pickKind(next as DataRole["kind"])
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="person">
                {t("person")}
              </SegmentedControlItem>
              <SegmentedControlItem value="channel">
                {t("channel")}
              </SegmentedControlItem>
            </SegmentedControl>
          </Field>
        )}
        {!role && kind === "person" && (
          <Field invalid={subjectError}>
            <FieldLabel id="data-role-person">{t("person")}</FieldLabel>
            {noOne ? (
              <FieldDescription>{t("noOneToAdd")}</FieldDescription>
            ) : (
              <Select
                items={people}
                value={person}
                onValueChange={(next) => next && setPerson(String(next))}
              >
                <SelectTrigger aria-labelledby="data-role-person">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {people.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {subjectError && <FieldError>{t(`errors.${failure}`)}</FieldError>}
          </Field>
        )}
        {!role && kind === "channel" && (
          <Field invalid={subjectError}>
            <FieldLabel htmlFor="data-role-channel">{t("channel")}</FieldLabel>
            <Input
              id="data-role-channel"
              autoComplete="off"
              spellCheck={false}
              maxLength={81}
              placeholder="#support"
              value={channel}
              onValueChange={(value) => {
                setChannel(value)
                setFailure(null)
              }}
            />
            {subjectError ? (
              <FieldError>
                {t(
                  failure === "duplicate"
                    ? "errors.duplicate"
                    : "errors.channel"
                )}
              </FieldError>
            ) : (
              <FieldDescription>{t("channelHint")}</FieldDescription>
            )}
          </Field>
        )}
        <Field invalid={failure === "role"}>
          <FieldLabel htmlFor="data-role-name">{t("roleLabel")}</FieldLabel>
          <Input
            id="data-role-name"
            autoComplete="off"
            maxLength={40}
            placeholder={t("rolePlaceholder")}
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {failure === "role" && <FieldError>{t("errors.role")}</FieldError>}
        </Field>
        <FieldSet>
          <FieldLegend variant="label">{t("readsLabel")}</FieldLegend>
          <FieldDescription>{t("ownHint")}</FieldDescription>
          <div className="grid gap-3">
            {sources.map((source) => (
              <Field key={source} orientation="horizontal">
                <FieldContent className="flex-1 self-center">
                  <FieldLabel id={`data-role-${source}`}>
                    {t(`source.${source}`)}
                  </FieldLabel>
                </FieldContent>
                <Select
                  items={levels}
                  value={access[source] ?? "none"}
                  onValueChange={(next) => {
                    if (!next) return
                    setTouched(true)
                    setAccess((current) => ({
                      ...current,
                      [source]: next as DataAccess,
                    }))
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    aria-labelledby={`data-role-${source}`}
                    className="w-40"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {levels.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </div>
        </FieldSet>
      </FieldGroup>
      <DialogFooter>
        {role && onRemove && (
          <Button
            variant="destructive-outline"
            type="button"
            className="w-full sm:me-auto sm:w-auto"
            disabled={pending}
            data-agent-confirm={confirmText(
              t("removeConfirm", { name: role.name })
            )}
            onClick={() => run(onRemove)}
          >
            {t("remove")}
          </Button>
        )}
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending} disabled={noOne}>
          {role ? t("save") : t("addConfirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The shape of the loaded page: the head, the filter and its count, six rows of the grid. */
export function DataRolesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="pill" className="w-48" />
          <Skeleton shape="line" className="h-3.5 w-20" />
        </div>
        <ListCardSkeleton rows={6} cells={5} />
      </div>
    </ScreenPageSkeleton>
  )
}
