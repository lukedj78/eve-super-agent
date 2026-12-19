import { defineSchedule } from "eve/schedules"

import webhooks from "../channels/webhooks"
import { startFromDelivery } from "../lib/webhook-work"

// Starts the work of any webhook call (H9) that the web app kept but did not manage to hand over, a minute or more
// after it arrived and within a day. A call is taken up once, so this never starts one twice.
export default defineSchedule({
  cron: "*/5 * * * *",
  async run({ to, waitUntil }) {
    if (!process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const { getDb, pendingDeliveryIds } =
          await import("@eve-super-agent/db")
        for (const id of await pendingDeliveryIds(getDb())) {
          const start = await startFromDelivery(id)
          if (!start) continue
          await to(webhooks, { deliveryId: start.deliveryId }).send(
            start.message,
            {
              auth: start.auth,
              title: start.title,
              idempotencyKey: `webhook:${start.deliveryId}`,
            }
          )
        }
      })()
    )
  },
})
