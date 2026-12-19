import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { act, goTo, readPage } from "../lib/browser/page"
import {
  hostOf,
  openTaskOf,
  pageForModel,
  keepShot,
  pageOfTask,
  recordStep,
} from "../lib/browser/task"
import { browserCaller, browserFailure } from "../lib/browser/tools"

// A step in the browser task the person let Eve do (D1): click, type, choose or press on a numbered control, or go to
// another address, then read the page again. Offered only while the chat has a task the person approved, so its steps
// do not ask one by one; a purchase or a sign-in asks on its own.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_act")
  if (!caller) return null
  const task = await openTaskOf(caller, ctx.session.id)
  if (!task?.approved || !task.remoteId) return null
  return defineTool({
    // Covered by the approval of the task itself (browser_open).
    approval: askFor("read"),
    description:
      "Act in the open browser task: click a control, type into a field, choose an option, press a key (like Enter) on a control, or go to another address; read the page again; or keep a screenshot for the person (value: what it shows), for a result or a confirmation. Controls are named by the numbers the last reading gave. Returns the page as it is after the step.",
    inputSchema: z.object({
      action: z.enum([
        "click",
        "type",
        "select",
        "press",
        "go",
        "read",
        "screenshot",
      ]),
      n: z.number().int().positive().optional(),
      value: z.string().max(2000).optional(),
    }),
    async execute({ action, n, value }) {
      try {
        const { task: current, page } = await pageOfTask(caller, ctx.session.id)
        if (action === "go") {
          await goTo(page, value ?? "")
          const view = await readPage(page)
          await recordStep(caller, current, {
            label: `Opened ${hostOf(view.url) ?? view.url}`,
            kind: "open",
            detail: view.url,
            location: view.url,
          })
          return { ok: true as const, page: pageForModel(view) }
        }
        if (action === "screenshot") {
          const label = (value ?? "").trim() || "Screenshot"
          await keepShot(caller, current, page, label)
          await recordStep(caller, current, {
            label: `Took a screenshot: ${label}`,
            kind: "read",
            location: page.url(),
          })
        } else if (action !== "read") {
          if (!n)
            return { ok: false as const, error: "Name the control's number." }
          if (action !== "click" && value === undefined)
            return {
              ok: false as const,
              error: "Say what to type, choose or press.",
            }
          const control = await act(
            page,
            action === "click"
              ? { action, n }
              : { action, n, value: value ?? "" }
          )
          const what = control?.label ? `"${control.label}"` : `control ${n}`
          await recordStep(caller, current, {
            label:
              action === "click"
                ? `Clicked ${what}`
                : action === "type"
                  ? `Typed into ${what}`
                  : action === "select"
                    ? `Chose ${value} in ${what}`
                    : `Pressed ${value} on ${what}`,
            kind: action === "click" ? "click" : "type",
            location: page.url(),
          })
        }
        return { ok: true as const, page: pageForModel(await readPage(page)) }
      } catch (error) {
        return browserFailure(error)
      }
    },
    toModelOutput(output) {
      return { type: "text", value: output.ok ? output.page : output.error }
    },
  })
})
