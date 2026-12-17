import { and, asc, desc, eq, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { task } from "./schema/tasks.ts"

// The workspace's task list (E1), for the page and, later, the agent's tools (T16). Every function takes the tenant that
// route auth verified (`TenantCaller.organizationId`, never an id from a prompt, a tool argument or the client) and every
// query is narrowed to it: a task of another workspace is not found, whatever its id. Who may write is the caller's
// business: today every member of the workspace may.

export type TaskStatus = "open" | "done"
export type TaskFilter = TaskStatus | "all"

/** Who a task is for, or who added it: a person of the workspace, or the agent. */
export type TaskPerson =
  { kind: "person"; id: string; name: string } | { kind: "agent" }

export type TaskRecord = {
  id: string
  title: string
  notes: string | null
  status: TaskStatus
  /** "2026-12-19", or null. */
  dueOn: string | null
  /** Null: for nobody yet. */
  assignee: TaskPerson | null
  /** Null: the person who added it has since deleted their account. */
  createdBy: TaskPerson | null
  createdAt: Date
  completedAt: Date | null
}

/** Who is writing: a person (their user id) or the agent, acting for the workspace. */
export type TaskActor = { userId: string } | { agent: true }

/** For a person of the workspace (their user id), for the agent, or for nobody. */
export type TaskAssignee = { userId: string } | "agent" | null

export const TASK_TITLE_MAX_LENGTH = 200
export const TASK_NOTES_MAX_LENGTH = 2000

/** A write the list refuses, named so the caller can say why in its own words. */
export class TaskInputError extends Error {
  readonly code: "title" | "notes" | "dueOn" | "assignee"
  constructor(code: TaskInputError["code"]) {
    super(`Invalid task ${code}`)
    this.name = "TaskInputError"
    this.code = code
  }
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** A real calendar day written as YYYY-MM-DD. */
export function isTaskDay(value: string): boolean {
  const match = DAY.exec(value)
  if (!match) return false
  const [, y, m, d] = match.map(Number) as [number, number, number, number]
  const day = new Date(Date.UTC(y, m - 1, d))
  return (
    day.getUTCFullYear() === y &&
    day.getUTCMonth() === m - 1 &&
    day.getUTCDate() === d
  )
}

function cleanTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim()
  if (!clean || clean.length > TASK_TITLE_MAX_LENGTH)
    throw new TaskInputError("title")
  return clean
}

function cleanNotes(notes: string | null): string | null {
  const clean = notes?.trim() || null
  if (clean && clean.length > TASK_NOTES_MAX_LENGTH)
    throw new TaskInputError("notes")
  return clean
}

function cleanDay(dueOn: string | null): string | null {
  if (dueOn == null || dueOn === "") return null
  if (!isTaskDay(dueOn)) throw new TaskInputError("dueOn")
  return dueOn
}

/** The assignee's columns, after checking that a person is a member of this workspace: nobody else can be named. */
async function assigneeColumns(
  db: Db,
  organizationId: string,
  assignee: TaskAssignee
) {
  if (assignee === null) return { assigneeId: null, assignedToAgent: false }
  if (assignee === "agent") return { assigneeId: null, assignedToAgent: true }
  const [row] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(
        eq(member.organizationId, organizationId),
        eq(member.userId, assignee.userId)
      )
    )
    .limit(1)
  if (!row) throw new TaskInputError("assignee")
  return { assigneeId: assignee.userId, assignedToAgent: false }
}

const assigneeName = sql<
  string | null
>`(select ${user.name} from ${user} where ${user.id} = ${task.assigneeId})`
const creatorName = sql<
  string | null
>`(select ${user.name} from ${user} where ${user.id} = ${task.createdBy})`

const columns = {
  id: task.id,
  title: task.title,
  notes: task.notes,
  status: task.status,
  dueOn: task.dueOn,
  assigneeId: task.assigneeId,
  assignedToAgent: task.assignedToAgent,
  assigneeName,
  createdBy: task.createdBy,
  createdByAgent: task.createdByAgent,
  creatorName,
  createdAt: task.createdAt,
  completedAt: task.completedAt,
}

type Row = {
  id: string
  title: string
  notes: string | null
  status: TaskStatus
  dueOn: string | null
  assigneeId: string | null
  assignedToAgent: boolean
  assigneeName: string | null
  createdBy: string | null
  createdByAgent: boolean
  creatorName: string | null
  createdAt: Date
  completedAt: Date | null
}

function person(
  agent: boolean,
  id: string | null,
  name: string | null
): TaskPerson | null {
  if (agent) return { kind: "agent" }
  return id && name ? { kind: "person", id, name } : null
}

function record(row: Row): TaskRecord {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    status: row.status,
    dueOn: row.dueOn,
    assignee: person(row.assignedToAgent, row.assigneeId, row.assigneeName),
    createdBy: person(row.createdByAgent, row.createdBy, row.creatorName),
    createdAt: new Date(row.createdAt),
    completedAt: row.completedAt ? new Date(row.completedAt) : null,
  }
}

/**
 * The workspace's tasks. Open ones first, the nearest day first and those without a day after them; then the done ones,
 * the latest finished first.
 */
export async function listTasks(
  db: Db,
  organizationId: string,
  filter: TaskFilter = "all"
): Promise<TaskRecord[]> {
  const where =
    filter === "all"
      ? eq(task.organizationId, organizationId)
      : and(eq(task.organizationId, organizationId), eq(task.status, filter))
  const rows = await db
    .select(columns)
    .from(task)
    .where(where)
    .orderBy(
      sql`case when ${task.status} = 'open' then 0 else 1 end`,
      sql`${task.dueOn} asc nulls last`,
      desc(task.completedAt),
      desc(task.createdAt),
      asc(task.id)
    )
  return (rows as Row[]).map(record)
}

/** One task of the workspace, or null when there is none with that id here. */
export async function getTask(
  db: Db,
  organizationId: string,
  id: string
): Promise<TaskRecord | null> {
  const [row] = await db
    .select(columns)
    .from(task)
    .where(and(eq(task.organizationId, organizationId), eq(task.id, id)))
    .limit(1)
  return row ? record(row as Row) : null
}

/** Adds a task to the workspace's list. Without an assignee, a person's task is theirs; the agent's is for nobody. */
export async function createTask(
  db: Db,
  organizationId: string,
  actor: TaskActor,
  input: {
    title: string
    notes?: string | null
    dueOn?: string | null
    assignee?: TaskAssignee
  }
): Promise<TaskRecord> {
  const assignee =
    input.assignee !== undefined
      ? input.assignee
      : "userId" in actor
        ? { userId: actor.userId }
        : null
  const id = crypto.randomUUID()
  await db.insert(task).values({
    id,
    organizationId,
    title: cleanTitle(input.title),
    notes: cleanNotes(input.notes ?? null),
    dueOn: cleanDay(input.dueOn ?? null),
    ...(await assigneeColumns(db, organizationId, assignee)),
    createdBy: "userId" in actor ? actor.userId : null,
    createdByAgent: "agent" in actor,
  })
  return (await getTask(db, organizationId, id))!
}

/** Changes a task of the workspace. Null when there is no task with that id here, and nothing is written. */
export async function updateTask(
  db: Db,
  organizationId: string,
  id: string,
  patch: {
    title?: string
    notes?: string | null
    dueOn?: string | null
    assignee?: TaskAssignee
    status?: TaskStatus
  }
): Promise<TaskRecord | null> {
  const values: Partial<typeof task.$inferInsert> = {}
  if (patch.title !== undefined) values.title = cleanTitle(patch.title)
  if (patch.notes !== undefined) values.notes = cleanNotes(patch.notes)
  if (patch.dueOn !== undefined) values.dueOn = cleanDay(patch.dueOn)
  if (patch.assignee !== undefined)
    Object.assign(
      values,
      await assigneeColumns(db, organizationId, patch.assignee)
    )
  if (patch.status !== undefined) {
    if (patch.status !== "open" && patch.status !== "done")
      throw new Error("Unknown task status")
    values.status = patch.status
    values.completedAt = patch.status === "done" ? new Date() : null
  }
  values.updatedAt = new Date()
  const updated = await db
    .update(task)
    .set(values)
    .where(and(eq(task.organizationId, organizationId), eq(task.id, id)))
    .returning({ id: task.id })
  if (updated.length === 0) return null
  return getTask(db, organizationId, id)
}

/** Deletes a task of the workspace. False when there is no task with that id here. */
export async function deleteTask(
  db: Db,
  organizationId: string,
  id: string
): Promise<boolean> {
  const deleted = await db
    .delete(task)
    .where(and(eq(task.organizationId, organizationId), eq(task.id, id)))
    .returning({ id: task.id })
  return deleted.length > 0
}
