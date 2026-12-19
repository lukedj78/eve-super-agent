import {
  createPageWatch,
  getDb,
  PageWatchInputError,
  WATCH_EVERY,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { moduleOn } from "../lib/capabilities"
import { workspaceToolCaller } from "../lib/knowledge"
import { watchAddress } from "../lib/page-watch-check"
import { privateCaller } from "../lib/person-context"

// C-7 and E10: the person asks Eve, on the web or by text, to keep an eye on a page (a price, a stock level, any
// change), and it lands among their watches. Checks cost nothing (no browser, no model); when the condition starts to
// hold the alert is on the Watches page and, when the person has texts on with a proved phone, in a text. Only in a
// private conversation, only with the Watches module on.
export default defineDynamic(async (ctx) => {
  if (!privateCaller(ctx)) return null
  if (!(await moduleOn(ctx, "watches"))) return null
  const caller = await workspaceToolCaller(ctx, "watch_page")
  if (!caller) return null
  return defineTool({
    // The person's own watch, which only reads a public page: the rule for reading decides.
    approval: askFor("read"),
    description:
      "Watch a web page for the person: a price under or over an amount, something back in stock, or any change. Give the page's address. Eve checks it on the schedule they choose and tells them when the condition starts to hold, on the Watches page and by text when their texts are on.",
    inputSchema: z.object({
      address: z.string().min(4).max(300).describe("The page's address."),
      condition: z
        .string()
        .max(200)
        .optional()
        .describe(
          'What to wait for, like "under €120" or "back in stock". Leave it out for any change.'
        ),
      every: z.enum(WATCH_EVERY).default("day").describe("How often to check."),
    }),
    async execute(input) {
      if (!watchAddress(input.address))
        return { added: false, reason: "That is not a web address." }
      try {
        const id = await createPageWatch(
          getDb(),
          caller.tenantId,
          caller.userId,
          {
            what: input.address,
            condition: input.condition ?? "",
            every: input.every,
          }
        )
        return { added: true, id, page: "/watches" }
      } catch (error) {
        if (error instanceof PageWatchInputError)
          return {
            added: false,
            reason: `The watch's ${error.code} is not valid.`,
          }
        throw error
      }
    },
  })
})
