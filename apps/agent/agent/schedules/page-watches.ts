import { defineSchedule } from "eve/schedules"

import { checkWatch } from "../lib/page-watch-check"

// Watches (E10): every fifteen minutes, the watches whose time has come (hourly, every six hours or daily, as each
// person set it) are read and checked, up to fifty at a time, oldest first.
export default defineSchedule({
  cron: "*/15 * * * *",
  async run({ waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const { getDb, watchesDue } = await import("@eve-super-agent/db")
        const db = getDb()
        for (const watch of await watchesDue(db)) await checkWatch(db, watch)
      })()
    )
  },
})
