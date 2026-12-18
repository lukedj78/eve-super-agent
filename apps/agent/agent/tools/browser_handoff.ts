import { createHandoff, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { openTaskOf, recordStep } from "../lib/browser/task"
import { browserCaller, browserFailure } from "../lib/browser/tools"

// Handing the screen to the person (D2): a step Eve cannot or must not do (a password, a code, a captcha, a choice that
// is theirs). A link valid for fifteen minutes, for that person only, opens the live screen with what is needed; the
// task waits, and the turn ends until they hand it back.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_handoff")
  if (!caller) return null
  const task = await openTaskOf(caller, ctx.session.id)
  if (!task?.remoteId) return null
  return defineTool({
    // It only asks the person to step in on their own task.
    approval: askFor("read"),
    description:
      "Ask the person to take the browser over for a step you cannot or must not do yourself: typing a password, a one-time code, a captcha, or a choice that is theirs. Say what is needed and up to six short steps. It ends your turn; the person hands the screen back when done.",
    inputSchema: z.object({
      need: z.string().min(3).max(500),
      steps: z.array(z.string().min(1).max(120)).max(6).default([]),
    }),
    endsTurn: true,
    async execute({ need, steps }) {
      try {
        const handoff = await createHandoff(
          getDb(),
          caller.tenantId,
          caller.userId,
          task.id,
          { need, steps }
        )
        if (!handoff) return { ok: false as const, error: "The task is gone." }
        await recordStep(caller, task, {
          label: `Waiting for you: ${need}`,
          kind: "wait",
        })
        const base = (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")
        return {
          ok: true as const,
          ui: "browser-handoff",
          id: task.id,
          need,
          link: `${base}/handoff/${handoff.token}`,
          expiresAt: handoff.expiresAt.toISOString(),
        }
      } catch (error) {
        return browserFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok
          ? "The person has a link to take the screen over. Wait for them."
          : output.error,
      }
    },
  })
})
