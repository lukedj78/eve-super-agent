"use client"

import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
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

// E1 · Tasks (/tasks): one table shared by the people of the workspace and the agent (T16 keeps the same list of tasks
// for the agent's tools and the page). Filter by state, add a task in a line, or ask Eve to add one in the chat.

export type Task = {
  id: string
  title: string
  owner: { name: string; agent?: boolean }
  due: string
  status: "open" | "done" | "overdue"
}

export type TaskFilter = "all" | "open" | "done"

export function TasksView({
  tasks,
  filter = "open",
  error,
  onFilterChange,
  onAdd,
  onAskEve,
  onRetry,
}: {
  tasks: readonly Task[]
  filter?: TaskFilter
  error?: ScreenError
  onFilterChange?: (filter: TaskFilter) => void
  onAdd?: (title: string) => void
  onAskEve?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E1")
  const empty = tasks.length === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onAskEve}>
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
        <ScreenEmpty
          icon="square-check"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={<AddTask onAdd={onAdd} />}
        />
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
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("task")}</TableHead>
                  <TableHead>{t("owner")}</TableHead>
                  <TableHead>{t("due")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell ink>{task.title}</TableCell>
                    <TableCell>
                      <Owner owner={task.owner} />
                    </TableCell>
                    <TableCell>{task.due}</TableCell>
                    <TableCell>
                      <Status status={task.status} />
                    </TableCell>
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
                      {task.owner.name} · {task.due}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Status status={task.status} />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          <AddTask onAdd={onAdd} />
        </div>
      )}
    </ScreenPage>
  )
}

function AddTask({ onAdd }: { onAdd?: (title: string) => void }) {
  const t = useTranslations("Screens.E1")
  return (
    <form
      className="flex w-full gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const field = new FormData(event.currentTarget).get("title")
        if (typeof field === "string" && field.trim()) onAdd?.(field.trim())
      }}
    >
      <Input
        name="title"
        aria-label={t("newTask")}
        placeholder={t("newTask")}
        className="min-w-0 flex-1"
      />
      <Button type="submit">
        <Icon name="plus" />
        {t("add")}
      </Button>
    </form>
  )
}

function Owner({ owner }: { owner: Task["owner"] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar size="sm" aria-hidden="true">
        <AvatarFallback>
          {owner.agent ? (
            <Icon name="sparkles" />
          ) : (
            owner.name
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
          )}
        </AvatarFallback>
      </Avatar>
      {owner.name}
    </span>
  )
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

/** The shape of the loaded page: the head, the filter, five rows of the table, the add line. */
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
