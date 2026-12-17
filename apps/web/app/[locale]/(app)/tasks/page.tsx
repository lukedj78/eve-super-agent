import type { TaskRecord } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { Task, TaskFilter } from "@/components/screens/work/e1-tasks"
import { TasksScreen } from "@/components/screens/work/tasks-screen"
import { pageTitle } from "@/lib/page-title"
import { getTasksPage } from "@/lib/tasks/data"

export const generateMetadata = pageTitle("Screens.E1", "title")

const FILTERS: readonly TaskFilter[] = ["all", "open", "done"]

/** The day before or after a YYYY-MM-DD day. */
function shift(day: string, by: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + by)
  return date.toISOString().slice(0, 10)
}

// E1: the workspace's tasks, read on the server for the workspace the session is active in. Every write is a server
// action that reads the session again; the filter is in the address (?filter=all|open|done), open by default.
export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const requested = (await searchParams).filter
  const filter = FILTERS.find((f) => f === requested) ?? "open"
  const [t, format, page] = await Promise.all([
    getTranslations("Screens.E1"),
    getFormatter(),
    getTasksPage(filter),
  ])
  const words: Record<string, string> = {
    [page.today]: t("today"),
    [shift(page.today, 1)]: t("tomorrow"),
    [shift(page.today, -1)]: t("yesterday"),
  }
  const year = page.today.slice(0, 4)
  const due = (day: string) =>
    words[day] ??
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      ...(day.startsWith(year) ? {} : { year: "numeric" }),
    })
  const task = (record: TaskRecord): Task => ({
    id: record.id,
    title: record.title,
    owner:
      record.assignee?.kind === "agent"
        ? { name: t("eve"), agent: true }
        : record.assignee
          ? { id: record.assignee.id, name: record.assignee.name }
          : null,
    due: record.dueOn ? due(record.dueOn) : null,
    dueOn: record.dueOn,
    notes: record.notes,
    status:
      record.status === "done"
        ? "done"
        : record.dueOn && record.dueOn < page.today
          ? "overdue"
          : "open",
  })
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <TasksScreen
        tasks={page.tasks.map(task)}
        total={page.total}
        filter={filter}
        people={page.people}
      />
    </AppPage>
  )
}
