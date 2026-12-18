import { call } from "eve/events"
import { defineHook } from "eve/hooks"

import { approvalOf } from "../lib/channels/contract"

// What waits on a person (I3): every approval or question Eve asks a member, on any channel, goes on their list when it
// opens and comes off when it is decided, so the Monday email can number what is still open and a reply can answer
// it. Only a member's own requests: a session that runs for the workspace (a service principal) has nobody to wait on.

const ready = () => Boolean(process.env.DATABASE_URL)

export default defineHook({
  events: {
    async "interaction.opened"(event, ctx) {
      const { request, subject, interactionId } = event.data
      if (request.kind !== "approval" && request.kind !== "question") return
      const caller = ctx.session.auth.current
      const tenantId = caller?.attributes.tenantId
      if (
        !ready() ||
        caller?.principalType !== "user" ||
        typeof tenantId !== "string"
      )
        return
      const asked =
        "callId" in subject
          ? approvalOf(call(ctx.view, subject.callId)?.input)
          : null
      const { getDb, recordWaitingRequest } =
        await import("@eve-super-agent/db")
      // A list that misses one request is better than a turn that fails: the request still shows where it was asked.
      await recordWaitingRequest(getDb(), {
        interactionId,
        organizationId: tenantId,
        userId: caller.principalId,
        sessionId: ctx.session.id,
        kind: request.kind,
        title: asked?.title || request.title || request.prompt,
        detail: asked
          ? asked.details
              .slice(0, 2)
              .map((item) => item.value)
              .join(" · ")
          : request.title
            ? request.prompt
            : "",
      }).catch((error: unknown) =>
        console.error("[waiting] could not record the request", error)
      )
    },
    async "interaction.settled"(event) {
      if (!ready()) return
      const { getDb, settleWaitingRequest } =
        await import("@eve-super-agent/db")
      await settleWaitingRequest(getDb(), event.data.interactionId).catch(
        (error: unknown) =>
          console.error("[waiting] could not settle the request", error)
      )
    },
  },
})
