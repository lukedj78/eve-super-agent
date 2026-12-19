import { defineSchedule } from "eve/schedules"

import { checkService } from "../lib/service-check"

// Service status (E12): "Eve asks the service every 5 minutes", at the app's own address from the configuration.
export default defineSchedule({
  cron: "*/5 * * * *",
  async run({ waitUntil }) {
    const appUrl = process.env.BETTER_AUTH_URL
    if (!process.env.DATABASE_URL || !appUrl) return
    waitUntil(
      (async () => {
        const { getDb } = await import("@eve-super-agent/db")
        await checkService(getDb(), appUrl)
      })()
    )
  },
})
