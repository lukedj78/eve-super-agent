import { getBrowserSettings, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { act, readPage } from "../lib/browser/page"
import {
  keepShot,
  openTaskOf,
  pageForModel,
  pageOfTask,
  recordStep,
} from "../lib/browser/task"
import { browserCaller, browserFailure } from "../lib/browser/tools"
import { firstPrice } from "../lib/page-watch-check"

// Paying in the browser (G9): the last step of a checkout, the button that places the order. Never above the person's
// purchase limit (Browser settings, G8); under it, the person approves this payment on its own card, with what, from
// whom and how much. Card details are never typed by Eve: the site's saved card, or the person through a handoff.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_purchase")
  if (!caller) return null
  const task = await openTaskOf(caller, ctx.session.id)
  if (!task?.approved || !task.remoteId) return null
  const { purchaseLimit } = await getBrowserSettings(
    getDb(),
    caller.tenantId,
    caller.userId
  )
  return defineTool({
    approval: askFor("spend", ({ input }) => {
      const order = input as { item?: string; seller?: string; total?: string }
      return `Let Eve pay ${order.total} to ${order.seller} for ${order.item}?`
    }),
    description:
      `Place an order in the browser: click the button that pays (by its number from the last reading), once the checkout shows the total and the card or account to pay with. Give what is bought, the seller and the total as the page shows it. The person approves each payment; one over their purchase limit is refused, so hand that step to them instead. Never type card numbers. The person's purchase limit is ${purchaseLimit}.`,
    inputSchema: z.object({
      item: z.string().min(2).max(200),
      seller: z.string().min(2).max(120),
      total: z.string().min(1).max(40),
      n: z.number().int().positive(),
    }),
    async execute({ item, seller, total, n }) {
      try {
        const amount = firstPrice(total)?.value ?? Number.NaN
        if (!Number.isFinite(amount))
          return {
            ok: false as const,
            error: "Give the total with its currency, as the page shows it.",
          }
        if (amount > purchaseLimit)
          return {
            ok: false as const,
            error: `${total} is over the person's purchase limit of ${purchaseLimit}. Ask them to take the screen over to pay.`,
          }
        const { task: current, page } = await pageOfTask(caller, ctx.session.id)
        await act(page, { action: "click", n })
        await recordStep(caller, current, {
          label: `Paid ${total} to ${seller} for ${item}`,
          kind: "click",
          location: page.url(),
        })
        await keepShot(caller, current, page, `After paying ${total}`)
        return { ok: true as const, page: pageForModel(await readPage(page)) }
      } catch (error) {
        return browserFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok
          ? `Clicked to pay. Check the page for the confirmation.\n\n${output.page}`
          : output.error,
      }
    },
  })
})
