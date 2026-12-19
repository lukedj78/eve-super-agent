import { defineSchedule } from "eve/schedules"

import factoryWork from "../channels/factory-work"
import { sendBoardReplies } from "../lib/factory-board"
import { carryFactoryRun, repoSetups } from "../lib/factory-work"

// The factory's work its pages asked for and the ask missed: replies written on the board (E16) sent on, repositories
// onboarded (E15) set up, runs answered or restarted (E5) taken up again. Each is taken up once, never twice.
export default defineSchedule({
  cron: "*/5 * * * *",
  async run({ to, waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const { getDb, pendingFactoryResumes, unsentFactoryReplies } =
          await import("@eve-super-agent/db")
        const db = getDb()
        for (const id of await unsentFactoryReplies(db))
          await sendBoardReplies(id)
        const starts = await repoSetups()
        for (const id of await pendingFactoryResumes(db)) {
          const start = await carryFactoryRun(id)
          if (start) starts.push(start)
        }
        for (const start of starts)
          await to(factoryWork, { address: start.address }).send(
            start.message,
            {
              auth: start.auth,
              title: start.title,
              idempotencyKey: start.key,
            }
          )
      })()
    )
  },
})
