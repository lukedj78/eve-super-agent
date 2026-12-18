import {
  getDb,
  getTask,
  TASK_NOTES_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  TaskInputError,
  updateTask,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { dataAccess, workspaceToolCaller } from "../lib/knowledge"
import { assigneeFrom, isOwnTask, taskBrief } from "../lib/tasks"
import { askFor } from "../lib/approval-policy"

// Eve changes a task on the shared list (T-16, E1): marks it done or open again, renames it, moves its day, hands it
// to someone. Only a task the person's data role lets Eve see (H12). Deleting stays on the Tasks page: never from a chat.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "update_task")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  if (access.tasks === "none") return null
  return defineTool({
    // It changes the list the whole team shares: a post, which the approval policy (H4) asks about by default.
    approval: askFor("post"),
    description:
      "Change a task on the shared list by its id: mark it done or open, rename it, change its notes, its day or who it is for. List tasks first to get the id.",
    inputSchema: z.object({
      id: z.string().min(1).max(100),
      status: z.enum(["open", "done"]).optional(),
      title: z.string().min(1).max(TASK_TITLE_MAX_LENGTH).optional(),
      notes: z.string().max(TASK_NOTES_MAX_LENGTH).optional(),
      due: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable()
        .optional()
        .describe("YYYY-MM-DD, or null to clear it."),
      for: z
        .string()
        .max(200)
        .optional()
        .describe('"me", "eve", "nobody", or a member\'s email.'),
    }),
    async execute(input) {
      const db = getDb()
      const task = await getTask(db, caller.tenantId, input.id)
      if (!task || (access.tasks === "own" && !isOwnTask(task, caller.userId)))
        return { changed: false, reason: "No task you may see has that id." }
      const assignee =
        input.for === undefined
          ? undefined
          : await assigneeFrom(input.for, caller)
      if (input.for !== undefined && assignee === undefined)
        return {
          changed: false,
          reason: "Nobody in this workspace has that email.",
        }
      try {
        const updated = await updateTask(db, caller.tenantId, input.id, {
          ...(input.status ? { status: input.status } : {}),
          ...(input.title ? { title: input.title } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.due !== undefined ? { dueOn: input.due } : {}),
          ...(assignee !== undefined ? { assignee } : {}),
        })
        return updated
          ? { changed: true, task: taskBrief(updated) }
          : { changed: false, reason: "No task you may see has that id." }
      } catch (error) {
        if (error instanceof TaskInputError)
          return { changed: false, reason: `The ${error.code} is not valid.` }
        throw error
      }
    },
  })
})
