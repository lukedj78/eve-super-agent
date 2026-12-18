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
