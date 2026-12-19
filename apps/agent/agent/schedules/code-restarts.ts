import { defineSchedule } from "eve/schedules"

import codeWork from "../channels/code-work"
import { carryCodeRun } from "../lib/code-work"

// Starts any coding task a person ran again from its page (E4) that the page's ask did not start. A restart is taken up
// once, so this never starts one twice.
export default defineSchedule({
  cron: "*/5 * * * *",
  async run({ to, waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const { getDb, pendingCodeRestarts } =
          await import("@eve-super-agent/db")
        for (const id of await pendingCodeRestarts(getDb())) {
          const restart = await carryCodeRun(id)
          if (!restart) continue
          await to(codeWork, { runId: restart.runId }).send(restart.message, {
            auth: restart.auth,
            title: restart.title,
            idempotencyKey: restart.key,
          })
        }
      })()
    )
  },
})
