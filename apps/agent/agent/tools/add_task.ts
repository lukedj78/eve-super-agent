import {
  createTask,
  getDb,
  TASK_NOTES_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  TaskInputError,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { dataAccess, workspaceToolCaller } from "../lib/knowledge"
import { assigneeFrom, taskBrief } from "../lib/tasks"
import { askFor } from "../lib/approval-policy"

// Eve adds a task to the workspace's shared list (T-16, E1), as Eve, for the person unless they name someone else. It
// shows on the Tasks page at once and anyone can change it there.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "add_task")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  if (access.tasks === "none") return null
  return defineTool({
    // It changes the list the whole team shares: a post, which the approval policy (H4) asks about by default.
    approval: askFor("post"),
    description:
      "Add a task to the workspace's shared task list. It is for the person you are talking to unless they say otherwise.",
    inputSchema: z.object({
      title: z.string().min(1).max(TASK_TITLE_MAX_LENGTH),
      notes: z.string().max(TASK_NOTES_MAX_LENGTH).optional(),
      due: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe("The day it is due, as YYYY-MM-DD."),
      for: z
        .string()
        .max(200)
        .default("me")
        .describe('"me", "eve", "nobody", or a member\'s email.'),
    }),
    async execute(input) {
      const assignee = await assigneeFrom(input.for, caller)
      if (assignee === undefined)
        return {
          added: false,
          reason: "Nobody in this workspace has that email.",
        }
      try {
        const task = await createTask(
          getDb(),
          caller.tenantId,
          { agent: true },
          {
            title: input.title,
            notes: input.notes ?? null,
            dueOn: input.due ?? null,
            assignee,
          }
        )
        return { added: true, task: taskBrief(task), page: "/tasks" }
      } catch (error) {
        if (error instanceof TaskInputError)
          return { added: false, reason: `The ${error.code} is not valid.` }
        throw error
      }
    },
  })
})
