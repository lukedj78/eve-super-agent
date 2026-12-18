import { getDb, recordRun } from "@eve-super-agent/db"
import { defineTool, type ToolContext } from "eve/tools"
import { z } from "zod"

// The tools are copied into the built agent's tools/ (apps/agent/test/e2e/stack.ts), so the caller is read here, as
// agent/lib/tenant.ts reads it: only from route auth, never from the model.
function caller(ctx: ToolContext) {
  const current = ctx.session.auth.current
  const tenantId = current?.attributes.tenantId
  if (current?.principalType !== "user" || typeof tenantId !== "string")
    throw new Error("An authenticated workspace member is required.")
  return { tenantId, userId: current.principalId }
}

// Records three browser runs for the person who asks, for the browser tests (E13): one done on two sites, one waiting
// for them to sign in, one failed. The agent's real browser records its runs the same way (a separate step).
const minutes = (n: number) => new Date(Date.now() - n * 60_000)
const at = (start: Date, seconds: number) =>
  new Date(start.getTime() + seconds * 1000).toISOString()

export default defineTool({
  description: "Record example browser runs for the person.",
  inputSchema: z.object({}),
  label: { start: () => "Recording runs", complete: () => "Runs recorded" },
  async execute(_input, ctx) {
    const me = caller(ctx)
    const db = getDb()
    const done = minutes(90)
    await recordRun(db, me.tenantId, {
      title: "Download the November invoice from the energy supplier",
      askedBy: me.userId,
      channel: "slack",
      outcome: "succeeded",
      startedAt: done,
      finishedAt: new Date(done.getTime() + 134_000),
      events: [
        { at: at(done, 0), kind: "open", title: "Opened the billing page", detail: "https://www.energy.example/billing" },
        { at: at(done, 20), kind: "click", title: "Opened the November invoice" },
        { at: at(done, 70), kind: "download", title: "Downloaded invoice-2026-11.pdf", detail: "412 KB" },
        { at: at(done, 110), kind: "open", title: "Opened the shared drive", detail: "https://drive.example/finance" },
        { at: at(done, 134), kind: "read", title: "Saved it under Finance / Invoices" },
      ],
    })
    const waiting = minutes(12)
    await recordRun(db, me.tenantId, {
      title: "Book the meeting room for Thursday's review",
      askedBy: me.userId,
      channel: "web",
      outcome: "needs-you",
      startedAt: waiting,
      events: [
        { at: at(waiting, 0), kind: "open", title: "Opened the room booking site", detail: "https://rooms.example/book" },
        { at: at(waiting, 15), kind: "wait", title: "Waiting for a sign-in", detail: "rooms.example", state: "waiting" },
      ],
    })
    const failed = minutes(300)
    await recordRun(db, me.tenantId, {
      title: "Check the delivery date of order 4471",
      askedBy: me.userId,
      channel: "email",
      outcome: "failed",
      startedAt: failed,
      finishedAt: new Date(failed.getTime() + 48_000),
      events: [
        { at: at(failed, 0), kind: "open", title: "Opened the order page", detail: "https://shop.example/orders/4471" },
        { at: at(failed, 48), kind: "error", title: "The page did not load", detail: "shop.example answered 503", state: "failed" },
      ],
    })
    return { recorded: 3 }
  },
})
