import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { endTask, openTaskOf } from "../lib/browser/task"
import { browserCaller, browserFailure } from "../lib/browser/tools"

// Ending the browser task (D1, E13): the browser closes, the run ends as done or failed, and what Eve says stays on
// the task's page. Offered while the chat has a task.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_finish")
  if (!caller) return null
  const task = await openTaskOf(caller, ctx.session.id)
  if (!task) return null
  return defineTool({
    // It only closes Eve's own browser.
    approval: askFor("read"),
    description:
      "End the browser task when it is done, or when it cannot be done: the browser closes. Say in one or two sentences what you did or why it failed.",
    inputSchema: z.object({
      done: z.boolean(),
      summary: z.string().min(3).max(1000),
    }),
    async execute({ done, summary }) {
      try {
        await endTask(caller, task, { done, summary })
        return { ok: true as const, id: task.id }
      } catch (error) {
        return browserFailure(error)
      }
    },
  })
})
