import { getDb, scheduleForRunNow } from "@eve-super-agent/db"
import { defineChannel, POST } from "eve/channels"

import { appSession } from "../lib/app-auth"
import { startRun } from "../lib/schedule-runner"

// The channel the schedules run on (F5). It has no chat of its own: each run is a session at `run:<run id>`, started by
// the runner (agent/schedules/runner.ts) through `receive`, or by its person with Run now. The result and any question
// show on the schedules page.
const schedules = defineChannel<undefined, void, { runId: string }>({
  async receive({ message, target, ...send }, { from }) {
    return from(`run:${target.runId}`).send(message, send)
  },
  routes: [
    // Run now: only the schedule's own person, signed in to its workspace, from the app's session cookie.
    POST(
      "/eve/v1/schedules/:id/run",
      async (request, { from, params, waitUntil }) => {
        const caller = await Promise.resolve(appSession()(request)).catch(
          () => null
        )
        const tenantId = caller?.attributes?.tenantId
        if (!caller || typeof tenantId !== "string")
          return Response.json({ error: "unauthorized" }, { status: 401 })
        const run = await scheduleForRunNow(
          getDb(),
          tenantId,
          caller.principalId,
          params.id ?? ""
        ).catch(() => null)
        if (!run) return Response.json({ error: "not_found" }, { status: 404 })
        waitUntil(
          startRun(
            (runId, text, options) => from(`run:${runId}`).send(text, options),
            run
          )
        )
        return Response.json({ runId: run.runId }, { status: 202 })
      }
    ),
  ],
})

export default schedules
