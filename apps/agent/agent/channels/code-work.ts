import { defineChannel, POST } from "eve/channels"

import { carryCodeRun } from "../lib/code-work"

// A coding task changed on its page (E4): the app asks here, with the task's id only, and the agent carries the change
// (`lib/code-work.ts`). A task run again gets a session of its own, as the person who started it.

type Target = { runId: string }
type State = { runId: string | null }

const address = (runId: string) => `code:${runId}`

export default defineChannel<State, { state: State }, Target>({
  state: { runId: null },
  context: (state) => ({ state }),
  routes: [
    POST("/eve/v1/code-work/:runId", async (_request, { from, params }) => {
      const restart = await carryCodeRun(String(params.runId ?? ""))
      if (restart)
        await from(address(restart.runId)).send(restart.message, {
          auth: restart.auth,
          title: restart.title,
          idempotencyKey: restart.key,
          state: { runId: restart.runId },
        })
      return Response.json(
        { ok: true, restarted: Boolean(restart) },
        { headers: { "cache-control": "no-store" } }
      )
    }),
  ],
  async receive({ target, ...send }, { from }) {
    return await from(address(target.runId)).send(send.message, {
      ...send,
      state: { runId: target.runId },
    })
  },
})
