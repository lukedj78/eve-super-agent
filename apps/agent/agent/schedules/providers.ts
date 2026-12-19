import { defineSchedule } from "eve/schedules"

import { checkProviders } from "../lib/models"

// Every quarter of an hour, the deployment's model providers are checked with their free key checks (B11), so the new
// chat knows before the first message whether any provider can answer. A turn checks them again as it starts.
export default defineSchedule({
  cron: "*/15 * * * *",
  async run({ waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(checkProviders().then(() => undefined))
  },
})
