import "server-only"

import {
  getDb,
  listTasks,
  schema,
  type TaskFilter,
  type TaskRecord,
} from "@eve-super-agent/db"
import { asc, eq } from "drizzle-orm"

import { getSessionTenant } from "@/lib/session"

// What the tasks page reads (E1): the workspace's list, through the same functions the agent's tools will use (T16),
// for the workspace the session is active in, read again from the database for this request.

export type TaskOwnerOption = { id: string; name: string; you: boolean }

export type TasksPage = {
  tasks: TaskRecord[]
  /** How many tasks the workspace has in all, to tell an empty workspace from an empty filter. */
  total: number
  /** The people a task can be for. */
  people: TaskOwnerOption[]
  /** Today where the reader is ("2026-12-17"): an open task due before it is overdue. */
  today: string
  timeZone: string
}

/** The day it is now in a time zone, as YYYY-MM-DD. */
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export async function getTasksPage(filter: TaskFilter): Promise<TasksPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const org = tenant.organizationId
  const [all, people, [me]] = await Promise.all([
    listTasks(db, org),
    db
      .select({ id: schema.user.id, name: schema.user.name })
      .from(schema.member)
      .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
      .where(eq(schema.member.organizationId, org))
      .orderBy(asc(schema.user.name)),
    db
      .select({ timezone: schema.user.timezone })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1),
  ])
  const timeZone = me?.timezone ?? "UTC"
  return {
    tasks:
      filter === "all" ? all : all.filter((task) => task.status === filter),
    total: all.length,
    people: people.map((p) => ({ ...p, you: p.id === tenant.userId })),
    today: todayIn(timeZone),
    timeZone,
  }
}
