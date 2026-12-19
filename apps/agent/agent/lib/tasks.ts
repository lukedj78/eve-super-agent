import {
  findChannelMember,
  getDb,
  type TaskAssignee,
  type TaskRecord,
} from "@eve-super-agent/db"

import type { DataAccessLevel } from "@eve-super-agent/db"
import type { TenantCaller } from "./tenant"

// The shared task list for the agent (T-16, E1): the same table as the Tasks page and its API. What Eve may see follows
// the person's data role for tasks (H12): all of the workspace's, only their own (added by them or for them), or none.

/** Whether a task counts as the caller's own: for them, or added by them. */
export const isOwnTask = (task: TaskRecord, userId: string) =>
  (task.assignee?.kind === "person" && task.assignee.id === userId) ||
  (task.createdBy?.kind === "person" && task.createdBy.id === userId)

/** The tasks the caller's data role lets Eve see. */
export function visibleTasks(
  tasks: readonly TaskRecord[],
  caller: TenantCaller,
  level: DataAccessLevel
) {
  if (level === "none") return []
  return level === "read"
    ? [...tasks]
    : tasks.filter((t) => isOwnTask(t, caller.userId))
}

/** A task as the model reads it: no dates as objects, people by name. */
export function taskBrief(task: TaskRecord) {
  const who = (p: TaskRecord["assignee"]) =>
    !p ? null : p.kind === "agent" ? "Eve" : p.name
  return {
    id: task.id,
    title: task.title,
    notes: task.notes,
    status: task.status,
    due: task.dueOn,
    for: who(task.assignee),
    addedBy: who(task.createdBy),
  }
}

/**
 * Who a task is for, from what the model wrote: "me" (the caller), "eve", "nobody", or a member's email in this
 * workspace. Undefined when the email is nobody's here, so the tool can say so.
 */
export async function assigneeFrom(
  raw: string,
  caller: TenantCaller
): Promise<TaskAssignee | undefined> {
  const value = raw.trim().toLowerCase()
  if (value === "me") return { userId: caller.userId }
  if (value === "eve") return "agent"
  if (value === "nobody") return null
  const person = await findChannelMember(getDb(), caller.tenantId, value)
  return person ? { userId: person.userId } : undefined
}

/** At most this many tasks are drawn as the chat's task-list card (B15); a longer list stays text. */
export const TASK_CARD_MAX = 50

/**
 * The task-list card the chat draws under the reply (B15): each task with its due date and whether it is open, done or
 * overdue (open and due before `today`, a YYYY-MM-DD date). Null when there is nothing to draw or too much.
 */
export function taskListCard(
  tasks: TaskRecord[],
  status: "open" | "done" | "all",
  today: string
) {
  if (tasks.length === 0 || tasks.length > TASK_CARD_MAX) return null
  return {
    ui: "task-list" as const,
    title:
      status === "open"
        ? "Open tasks"
        : status === "done"
          ? "Done tasks"
          : "Tasks",
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title.slice(0, 400),
      due: task.dueOn ?? "No date",
      status:
        task.status === "done"
          ? ("done" as const)
          : task.dueOn && task.dueOn < today
            ? ("overdue" as const)
            : ("open" as const),
    })),
  }
}
