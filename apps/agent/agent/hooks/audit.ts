import { call } from "eve/events"
import { defineHook } from "eve/hooks"

// Eve's own actions in the audit trail (US-3, T-16): when a call the approval policy decided (anything but reading)
// finishes, the workspace's trail gets "Eve for <the person who asked>", what it did, and who approved it. A call that
// was refused or failed changed nothing and is left out. The trail is the H5 page, the same rows people's changes use.

export default defineHook({
  events: {
    async "call.settled"(event, ctx) {
      if (event.data.outcome !== "completed" || !process.env.DATABASE_URL)
        return
      const caller = ctx.session.auth.current
      const tenantId = caller?.attributes.tenantId
      if (caller?.principalType !== "user" || typeof tenantId !== "string")
        return
      const label = event.data.label ?? call(ctx.view, event.data.callId)?.label
      const { getDb, recordAgentAction } = await import("@eve-super-agent/db")
      // A trail that cannot be written never fails the turn: the action already happened, so it is logged instead.
      await recordAgentAction(
        getDb(),
        tenantId,
        event.data.callId,
        typeof label === "string" ? label : undefined
      ).catch((error: unknown) =>
        console.error("[audit] could not record Eve's action", error)
      )
    },
  },
})
