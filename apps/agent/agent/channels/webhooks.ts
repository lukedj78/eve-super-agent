import { defineChannel, POST } from "eve/channels"

import { recordDelivery, startFromDelivery } from "../lib/webhook-work"

// Work started by another system's call (H9). The web app keeps the call at /api/hooks/{id} and then asks here to start
// it; `schedules/webhook-sweep.ts` starts any call that was not asked for. Either way the call is taken up once: a
// second ask finds it already started. The ask carries only the call's random id, and the instruction and body are
// read from the database, so asking again, or asking for a call that is not there, starts nothing. Each call gets its
// own session, as the workspace; the reply it ends on is kept with the call for the admins' log.

type Target = { deliveryId: string }
type State = { deliveryId: string | null }

const address = (deliveryId: string) => `delivery:${deliveryId}`

export default defineChannel<State, { state: State }, Target>({
  state: { deliveryId: null },
  context: (state) => ({ state }),
  routes: [
    POST(
      "/eve/v1/webhook-work/:deliveryId",
      async (_request, { from, params }) => {
        const start = await startFromDelivery(String(params.deliveryId ?? ""))
        if (!start)
          return Response.json(
            { ok: true, started: false },
            { headers: { "cache-control": "no-store" } }
          )
        await from(address(start.deliveryId)).send(start.message, {
          auth: start.auth,
          title: start.title,
          idempotencyKey: `webhook:${start.deliveryId}`,
          state: { deliveryId: start.deliveryId },
        })
        return Response.json(
          { ok: true, started: true },
          { status: 202, headers: { "cache-control": "no-store" } }
        )
      }
    ),
  ],
  async receive({ target, ...send }, { from }) {
    const { deliveryId } = target
    return await from(address(deliveryId)).send(send.message, {
      ...send,
      state: { deliveryId },
    })
  },
  events: {
    "turn.started"(_event, ctx) {
      const deliveryId = ctx.channel.state.deliveryId
      if (deliveryId)
        ctx.waitUntil(recordDelivery(deliveryId, { sessionId: ctx.session.id }))
    },
    "content.completed"(event, ctx) {
      const deliveryId = ctx.channel.state.deliveryId
      if (deliveryId && event.data.phase === "reply")
        ctx.waitUntil(
          recordDelivery(deliveryId, {
            sessionId: ctx.session.id,
            reply: String(event.data.value ?? ""),
          })
        )
    },
  },
})
