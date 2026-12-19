import { getDb, updateBrowserTask } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { goTo, readPage } from "../lib/browser/page"
import {
  hostOf,
  pageForModel,
  recordStep,
  startTask,
} from "../lib/browser/task"
import { browserCaller, browserFailure, channelOf } from "../lib/browser/tools"

// Eve's browser (D1, E13): a task in a browser, started from the person's own chat. The first page opens once the
// person lets Eve use the browser for it (the workspace's rule for the browser); the task's page shows each step, the
// live screen and the screenshots, and the run is recorded as Eve works. Opening another page goes on in the same task.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_open")
  if (!caller) return null
  return defineTool({
    approval: askFor(
      "browser",
      ({ input }) =>
        `Let Eve use the browser to ${String(input.task)}? It starts at ${String(input.url)}.`
    ),
    description:
      "Open a web page in your browser, for a task the person asked for. Name the task in a few words (it titles the task, like 'book the meeting room'). Returns the page's words and its numbered controls; act on them with browser_act. The person can watch and take over from the task's page.",
    inputSchema: z.object({
      task: z.string().min(3).max(120),
      url: z.string().url().max(2000),
    }),
    async execute({ task: title, url }) {
      try {
        const { task, page } = await startTask(caller, ctx.session.id, {
          title,
          channel: channelOf(ctx),
        })
        await updateBrowserTask(
          getDb(),
          caller.tenantId,
          caller.userId,
          task.id,
          {
            approved: true,
          }
        )
        await goTo(page, url)
        const view = await readPage(page)
        await recordStep(caller, task, {
          label: `Opened ${hostOf(view.url) ?? view.url}`,
          kind: "open",
          detail: view.url,
          location: view.url,
        })
        return {
          ok: true as const,
          ui: "browser-task",
          id: task.id,
          title: task.title,
          live: Boolean(task.liveUrl),
          page: pageForModel(view),
        }
      } catch (error) {
        return browserFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok
          ? `${output.page}\n\nThe person can follow this task at /browser/${output.id}.`
          : output.error,
      }
    },
  })
})
