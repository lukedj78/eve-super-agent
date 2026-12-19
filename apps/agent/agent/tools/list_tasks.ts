import { getDb, listTasks } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { createFence } from "../lib/guards"
import { dataAccess, workspaceToolCaller } from "../lib/knowledge"
import { taskBrief, taskListCard, visibleTasks } from "../lib/tasks"
import { askFor } from "../lib/approval-policy"

const fenceTasks = createFence({ label: "tasks", maxChars: 12_000 })

// The workspace's shared task list (T-16, E1), as far as the person's data role for tasks lets Eve see it (H12). The
// chat draws what comes back as its task-list card (B15); the model reads the tasks as data.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "list_tasks")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  if (access.tasks === "none") return null
  return defineTool({
    // It only reads: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "List tasks from the workspace's shared task list, with their ids, who each is for, and when it is due.",
    inputSchema: z.object({
      status: z.enum(["open", "done", "all"]).default("open"),
    }),
    async execute({ status }) {
      const tasks = visibleTasks(
        await listTasks(getDb(), caller.tenantId, status),
        caller,
        access.tasks
      )
      return {
        ...taskListCard(tasks, status, new Date().toISOString().slice(0, 10)),
        found: tasks.map(taskBrief),
        onlyOwn: access.tasks === "own",
      }
    },
    toModelOutput(output) {
      if (output.found.length === 0)
        return { type: "text", value: "No tasks match." }
      return {
        type: "text",
        value: `${output.onlyOwn ? "Only the person's own tasks are shown.\n" : ""}${fenceTasks(JSON.stringify(output.found))}`,
      }
    },
  })
})
