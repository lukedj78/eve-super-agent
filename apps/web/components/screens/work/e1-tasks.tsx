"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition, type ReactNode } from "react"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import { Link } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { confirmText } from "@/components/agent/confirm-text"

// E1 · Tasks (/tasks): one list shared by the people of the workspace and the agent (T16 keeps the same list for the
// agent's tools and the page). Filter by state, add a task in a line, mark it done, change or delete it from its row,
// or ask Eve to add one in the chat.

export type Task = {
  id: string
  title: string
  /** Null: for nobody yet. `id` is the person's user id, absent for the agent. */
  owner: { id?: string; name: string; agent?: boolean } | null
  /** The day as the reader says it ("Today", "Dec 19"); null: no date. */
  due: string | null
  /** The day as stored ("2026-12-19"), for the edit form. */
  dueOn?: string | null
  notes?: string | null
  status: "open" | "done" | "overdue"
}

export type TaskFilter = "all" | "open" | "done"

/** A person a task can be for. */
export type TaskPerson = { id: string; name: string; you?: boolean }

export type TaskEdit = {
  title: string
  owner: string
  dueOn: string
  notes: string
}

type Act<A extends unknown[]> = (...args: A) => Promise<ActionResult>
const ok = async (): Promise<ActionResult> => ({ ok: true })

export function TasksView({
  tasks,
  total = tasks.length,
  filter = "open",
  people = [],
  error,
  askEveHref = "/chat",
  onFilterChange,
  onAdd = ok,
  onSetDone = ok,
  onEdit = ok,
  onDelete = ok,
  onRetry,
}: {
  tasks: readonly Task[]
  /** Every task of the workspace, whatever the filter: none at all is the empty state. */
  total?: number
  filter?: TaskFilter
  people?: readonly TaskPerson[]
  error?: ScreenError
  askEveHref?: string
  onFilterChange?: (filter: TaskFilter) => void
  onAdd?: Act<[title: string]>
  onSetDone?: Act<[id: string, done: boolean]>
  onEdit?: Act<[id: string, edit: TaskEdit]>
  onDelete?: Act<[id: string]>
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E1")
  const [failure, setFailure] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [, startTransition] = useTransition()
  const empty = total === 0 && !error

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  const menu = (task: Task) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        variant="ghost"
        size="icon-sm"
        aria-label={t("actionsFor", { title: task.title })}
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem
          onClick={() => run(() => onSetDone(task.id, task.status !== "done"))}
        >
          <Icon name={task.status === "done" ? "rotate-ccw" : "circle-check"} />
          {task.status === "done" ? t("reopen") : t("markDone")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setEditing(task)}>
          <Icon name="pencil" />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setDeleting(task)}
        >
          <Icon name="trash" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" render={<Link href={askEveHref} />}>
          <Icon name="sparkles" />
          {t("askEve")}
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
        <div className="grid gap-4">
          <Failure failure={failure} />
          <ScreenEmpty
            icon="square-check"
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={<AddTask onAdd={onAdd} />}
          />
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as TaskFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="open">
                {t("open")}
              </SegmentedControlItem>
              <SegmentedControlItem value="done">
                {t("done")}
              </SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: tasks.length })}
            </span>
          </div>
          <Failure failure={failure} />
          {tasks.length === 0 ? (
            <ScreenEmpty
              icon={filter === "done" ? "circle-check" : "square-check"}
              title={filter === "done" ? t("noneDone") : t("noneOpen")}
              description={
                filter === "done"
                  ? t("noneDoneDescription")
                  : t("noneOpenDescription")
              }
            />
          ) : (
            <>
              <Card size="sm" className="max-md:hidden">
                <Table
                  aria-label={t("title")}
                  appearance="card"
                  cellAlign="middle"
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("task")}</TableHead>
                      <TableHead>{t("owner")}</TableHead>
                      <TableHead>{t("due")}</TableHead>
                      <TableHead>{t("status")}</TableHead>
                      <TableHead>
                        <span className="sr-only">{t("actions")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((task) => (
                      <TableRow key={task.id}>
                        <TableCell ink>{task.title}</TableCell>
                        <TableCell>
                          <Owner owner={task.owner} />
                        </TableCell>
                        <TableCell>{task.due ?? <NoDate />}</TableCell>
                        <TableCell>
                          <Status status={task.status} />
                        </TableCell>
                        <TableCell numeric>{menu(task)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
              <Card size="sm" className="md:hidden">
                <ItemGroup bleed>
                  {tasks.map((task) => (
                    <Item key={task.id} size="row">
                      <ItemContent>
                        <ItemTitle>{task.title}</ItemTitle>
                        <ItemDescription>
                          {task.owner?.name ?? t("nobody")} ·{" "}
                          {task.due ?? t("noDate")}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Status status={task.status} />
                        {menu(task)}
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </Card>
            </>
          )}
          <AddTask onAdd={onAdd} />
        </div>
      )}
      <EditDialog
        task={editing}
        people={people}
        onClose={() => setEditing(null)}
        onEdit={onEdit}
      />
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deleteTitle", { title: deleting?.title ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("deleteTitle", { title: deleting?.title ?? "" })
              )}
              variant="destructive"
              onClick={() => {
                const task = deleting
                if (task) run(() => onDelete(task.id))
              }}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScreenPage>
  )
}

/** A write that failed: the reason in the person's words, above the list. */
function Failure({ failure }: { failure: string | null }) {
  const t = useTranslations("Screens.E1")
  if (!failure) return null
  return (
    <Alert variant="destructive" appearance="soft-tone" live>
      <Icon name="circle-alert" />
      <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
    </Alert>
  )
}

function AddTask({ onAdd }: { onAdd: Act<[title: string]> }) {
  const t = useTranslations("Screens.E1")
  const [title, setTitle] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      noValidate
      className="grid w-full gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const clean = title.trim()
        if (!clean || pending) return
        setFailure(null)
        startTransition(async () => {
          const result = await onAdd(clean)
          if (!result.ok) return setFailure(result.error)
          setTitle("")
        })
      }}
    >
      <Field invalid={failure !== null}>
        <div className="flex w-full gap-2">
          <Input
            name="title"
            aria-label={t("newTask")}
            placeholder={t("newTask")}
            autoComplete="off"
            maxLength={200}
            value={title}
            onValueChange={(value) => {
              setTitle(value)
              if (failure) setFailure(null)
            }}
            className="min-w-0 flex-1"
          />
          <Button type="submit" pending={pending}>
            <Icon name="plus" />
            {t("add")}
          </Button>
        </div>
        {failure && <FieldError>{t(`errors.${failure}`)}</FieldError>}
      </Field>
    </form>
  )
}

function EditDialog({
  task,
  people,
  onClose,
  onEdit,
}: {
  task: Task | null
  people: readonly TaskPerson[]
  onClose: () => void
  onEdit: Act<[id: string, edit: TaskEdit]>
}) {
  const t = useTranslations("Screens.E1")
  return (
    <Dialog open={task !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editDescription")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each edit starts from the task as it is. */}
        {task && (
          <EditForm
            task={task}
            people={people}
            onClose={onClose}
            onEdit={onEdit}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The errors shown under their own field; the rest go in an alert above the form. */
const FIELD_ERRORS = new Set(["title", "dueOn", "notes", "assignee"])

function EditForm({
  task,
  people,
  onClose,
  onEdit,
}: {
  task: Task
  people: readonly TaskPerson[]
  onClose: () => void
  onEdit: Act<[id: string, edit: TaskEdit]>
}) {
  const t = useTranslations("Screens.E1")
  const [title, setTitle] = useState(task.title)
  const [owner, setOwner] = useState(
    task.owner?.agent ? "agent" : (task.owner?.id ?? "")
  )
  const [dueOn, setDueOn] = useState(task.dueOn ?? "")
  const [notes, setNotes] = useState(task.notes ?? "")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const owners = [
    { value: "", label: t("nobody") },
    { value: "agent", label: t("eve") },
    ...people.map((person) => ({
      value: person.id,
      label: person.you ? t("you", { name: person.name }) : person.name,
    })),
  ]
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
        if (!title.trim()) return setFailure("title")
        startTransition(async () => {
          const result = await onEdit(task.id, { title, owner, dueOn, notes })
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !FIELD_ERRORS.has(failure) && <Failure failure={failure} />}
        <Field invalid={failure === "title"}>
          <FieldLabel>{t("titleLabel")}</FieldLabel>
          <Input
            name="title"
            value={title}
            maxLength={200}
            autoFocus
            onValueChange={setTitle}
          />
          {fieldError("title")}
        </Field>
        <Field invalid={failure === "assignee"}>
          <FieldLabel>{t("owner")}</FieldLabel>
          <Select
            items={owners}
            value={owner}
            onValueChange={(next) => typeof next === "string" && setOwner(next)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {owners.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldError("assignee")}
        </Field>
        <Field invalid={failure === "dueOn"}>
          <FieldLabel>{t("due")}</FieldLabel>
          <Input
            name="dueOn"
            type="date"
            value={dueOn}
            onValueChange={setDueOn}
          />
          <FieldDescription>{t("dueHint")}</FieldDescription>
          {fieldError("dueOn")}
        </Field>
        <Field invalid={failure === "notes"}>
          <FieldLabel>{t("notes")}</FieldLabel>
          <Textarea
            name="notes"
            value={notes}
            rows={3}
            maxLength={2000}
            onValueChange={setNotes}
          />
          <FieldDescription>{t("notesHint")}</FieldDescription>
          {fieldError("notes")}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("save")}
        </Button>
      </DialogFooter>
    </form>
  )
}

function Owner({ owner }: { owner: Task["owner"] }) {
  const t = useTranslations("Screens.E1")
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar size="sm" aria-hidden="true">
        <AvatarFallback>
          {owner?.agent ? (
            <Icon name="sparkles" />
          ) : owner ? (
            owner.name
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
          ) : (
            <Icon name="user" />
          )}
        </AvatarFallback>
      </Avatar>
      {owner ? (
        owner.name
      ) : (
        <span className="text-muted-foreground">{t("nobody")}</span>
      )}
    </span>
  )
}

function NoDate(): ReactNode {
  const t = useTranslations("Screens.E1")
  return <span className="text-muted-foreground">{t("noDate")}</span>
}

function Status({ status }: { status: Task["status"] }) {
  const t = useTranslations("Screens.E1")
  const variant =
    status === "done"
      ? "success"
      : status === "overdue"
        ? "destructive"
        : "info"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

/** The shape of the loaded page: the head, the filter, six rows of the table, the add line. */
export function TasksSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <Skeleton shape="pill" className="w-60" />
        <Card size="sm">
          <ItemGroup bleed>
            {Array.from({ length: 6 }, (_, i) => (
              <Item key={i} size="row">
                <ItemContent>
                  <div className="flex items-center gap-4">
                    <Skeleton shape="line" className="h-3.5 flex-[2]" />
                    <Skeleton
                      shape="line"
                      className="h-3.5 flex-1 max-md:hidden"
                    />
                    <Skeleton
                      shape="line"
                      className="h-3.5 w-16 max-md:hidden"
                    />
                  </div>
                </ItemContent>
                <ItemActions>
                  <Skeleton shape="pill" className="h-5 w-14" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </Card>
        <Skeleton shape="field" className="w-full" />
      </div>
    </ScreenPageSkeleton>
  )
}
