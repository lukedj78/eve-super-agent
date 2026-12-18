import { getDb, listPageWatches, recordWatchCheck } from "@eve-super-agent/db"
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

// Checks the person's watches once, for the browser tests (E10): the newest meets its condition and sends an alert, the
// next cannot reach its page, the rest see nothing new. The agent's real checks record the same way (a separate step).
export default defineTool({
  description: "Check the person's watches now.",
  inputSchema: z.object({}),
  label: { start: () => "Checking watches", complete: () => "Watches checked" },
  async execute(_input, ctx) {
    const me = caller(ctx)
    const db = getDb()
    const watches = await listPageWatches(db, me.tenantId, me.userId)
    for (const [index, watch] of watches.entries())
      await recordWatchCheck(
        db,
        me.tenantId,
        watch.id,
        index === 0
          ? { last: "€112", met: true, alert: "Dropped to €112, under your €120" }
          : index === 1
            ? { last: "No answer", failed: true, alert: "The page did not answer twice in a row" }
            : { last: "No change" }
      )
    return { checked: watches.length }
  },
})
