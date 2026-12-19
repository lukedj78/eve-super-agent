import { defineSchedule } from "eve/schedules"

import { syncSource } from "../lib/source-sync"

// Company sources (F6): every ten minutes, up to three sources due for a read (new, asked again, or read more than a
// day ago) are read into the knowledge base.
export default defineSchedule({
  cron: "*/10 * * * *",
  async run({ waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const { claimSourcesToSync, getDb } =
          await import("@eve-super-agent/db")
        const db = getDb()
        for (const source of await claimSourcesToSync(db))
          await syncSource(db, source)
      })()
    )
  },
})
