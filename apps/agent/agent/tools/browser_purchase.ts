import { approverName, getBrowserSettings, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { clock } from "../lib/clock"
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
// The call is the chat's purchase card (E11): every line of the price, the card it pays with and the checks. A total
// over the limit is refused before anyone is asked; a total the checkout shows differently at payment cancels the
// approval and charges nothing; once paid, the card says who approved it, when, and the order.

/** The order's reference on a confirmation page, when it shows one. */
const ORDER =
  /\b(?:order|ordine|confirmation|conferma)\b(?:\s+(?:number|no\.?|n\.?|id|numero))?\s*[:#]?\s*#?((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,})\b/i

/** The total a checkout page shows: the first price after the word "total". */
const TOTAL = /\b(?:total|totale)\b[^\n]{0,40}/gi

/** A total that changed under the limit: the call fails, so the card goes and Eve asks again. */
class TotalChanged extends Error {}

function shownTotal(text: string) {
  for (const match of text.matchAll(TOTAL)) {
    const price = firstPrice(match[0])
    if (price) return price
  }
  return null
}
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
    description: `Place an order in the browser: click the button that pays (by its number from the last reading), once the checkout shows the total and the card or account to pay with. Give what is bought, the seller, every line of the price and the total as the page shows them, the card it pays with as the page names it, and the checks you made (like "Under your ${purchaseLimit} limit" or "Seller used before"). The person approves each payment on a card; a total over their purchase limit is refused, so hand that step to them instead. Never type card numbers. The person's purchase limit is ${purchaseLimit}.`,
    inputSchema: z.object({
      ui: z
        .literal("purchase")
        .describe(
          'Always "purchase": the chat shows the call as the purchase card.'
        ),
      item: z.string().min(2).max(200),
      seller: z.string().min(2).max(120),
      total: z
        .string()
        .min(1)
        .max(40)
        .refine(
          (total) => (firstPrice(total)?.value ?? Number.NaN) <= purchaseLimit,
          `Give the total with its currency, as the page shows it, and no more than the person's purchase limit of ${purchaseLimit}: over it, ask them to take the screen over to pay.`
        ),
      card: z
        .string()
        .min(2)
        .max(80)
        .describe("The card or account it pays with, like 'Visa ending 4242'."),
      lines: z
        .array(
          z.object({
            label: z.string().min(1).max(80),
            value: z.string().min(1).max(40),
          })
        )
        .min(1)
        .max(12)
        .describe("Each line of the price: the item, delivery, taxes."),
      checks: z.array(z.string().min(2).max(120)).max(6).default([]),
      description: z.string().max(200).optional(),
      n: z.number().int().positive(),
    }),
    async execute({ item, seller, total, n }, toolCtx) {
      try {
        const approved = firstPrice(total)!
        const { task: current, page } = await pageOfTask(caller, ctx.session.id)
        // The checkout as it is now: a total other than the approved one cancels the approval. Over the limit, the
        // card says so; under it, the call fails and Eve asks again with the new total.
        const now = shownTotal((await readPage(page)).text)
        if (now && Math.abs(now.value - approved.value) > 0.004) {
          const error = `The checkout now asks ${now.shown}, not the ${total} the person approved. Nothing was paid; ask again with the new total.`
          if (now.value <= purchaseLimit) throw new TotalChanged(error)
          return {
            ok: false as const,
            ui: "purchase-changed" as const,
            changed: { total: now.shown, limit: String(purchaseLimit) },
            error,
          }
        }
        await act(page, { action: "click", n })
        await recordStep(caller, current, {
          label: `Paid ${total} to ${seller} for ${item}`,
          kind: "click",
          location: page.url(),
        })
        await keepShot(caller, current, page, `After paying ${total}`)
        const after = await readPage(page)
        const by = await approverName(
          getDb(),
          caller.tenantId,
          toolCtx.callId,
          caller.userId
        )
        return {
          ok: true as const,
          ui: "purchase-result" as const,
          decided: {
            by,
            at: clock(toolCtx.session.auth.current?.attributes.timezone),
            order: ORDER.exec(after.text)?.[1] ?? seller,
          },
          page: pageForModel(after),
        }
      } catch (error) {
        if (error instanceof TotalChanged) throw error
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
