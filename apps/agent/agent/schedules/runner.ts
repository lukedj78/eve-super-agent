import { defineSchedule } from "eve/schedules"

import schedules from "../channels/schedules"
import { tick } from "../lib/schedule-runner"

// Every quarter of an hour (the most often Vercel's Hobby plan allows): the schedules that came due since the last tick,
// and the runs whose person answered. A schedule for 08:00 runs between 08:00 and 08:15.
export default defineSchedule({
  cron: "*/15 * * * *",
  async run({ to, waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      tick((runId, message, options) =>
        to(schedules, { runId }).send(message, options)
      )
    )
  },
})
