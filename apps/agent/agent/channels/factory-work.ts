import { defineChannel, POST } from "eve/channels"

import { sendBoardReplies } from "../lib/factory-board"
import {
  carryFactoryRun,
  type FactoryStart,
  repoSetups,
} from "../lib/factory-work"

// The factory's pages ask here, with an id only, and the agent does the rest from the database: a reply written on the
// board (E16) goes on to GitHub or Slack (`lib/factory-board.ts`); a repository an admin onboarded (E15) and a run a
// person answered or restarted (E5) start a session of their own (`lib/factory-work.ts`). Asking again does nothing
// twice.

type Target = { address: string }
type State = { address: string | null }

const json = (body: unknown) =>
  Response.json(body, { headers: { "cache-control": "no-store" } })

export default defineChannel<State, { state: State }, Target>({
  state: { address: null },
  context: (state) => ({ state }),
  routes: [
    POST(
      "/eve/v1/factory-work/threads/:threadId",
      async (_request, { params }) => {
        const sent = await sendBoardReplies(String(params.threadId ?? ""))
        return json({ ok: true, sent })
      }
    ),
    POST("/eve/v1/factory-work/setups", async (_request, { from }) => {
      const starts = await repoSetups()
      for (const start of starts) await begin(from, start)
      return json({ ok: true, started: starts.length })
    }),
    POST("/eve/v1/factory-work/runs/:runId", async (_request, { from, params }) => {
      const start = await carryFactoryRun(String(params.runId ?? ""))
      if (start) await begin(from, start)
      return json({ ok: true, resumed: Boolean(start) })
    }),
  ],
  async receive({ target, ...send }, { from }) {
    return await from(target.address).send(send.message, {
      ...send,
      state: { address: target.address },
    })
  },
})

type From = (address: string) => {
  send: (
    message: string,
    options: {
      auth: FactoryStart["auth"]
      title: string
      idempotencyKey: string
      state: State
    }
  ) => Promise<unknown>
}

async function begin(from: From, start: FactoryStart) {
  await from(start.address).send(start.message, {
    auth: start.auth,
    title: start.title,
    idempotencyKey: start.key,
    state: { address: start.address },
  })
}
