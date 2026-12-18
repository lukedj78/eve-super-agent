import { defineSchedule } from "eve/schedules"

// The Monday email (I3), at 08:00 Rome time: see `lib/channels/digest.ts`. Off until the deployment has Eve's own
// address (EVE_AGENT_EMAIL), where replies arrive, and a way to send (RESEND_API_KEY, EMAIL_FROM).
export default defineSchedule({
  cron: "0 8 * * 1",
  timezone: "Europe/Rome",
  async run({ waitUntil }) {
    const agentEmail = process.env.EVE_AGENT_EMAIL?.trim()
    if (!agentEmail || !process.env.DATABASE_URL) return
    waitUntil(
      (async () => {
        const [{ getDb }, { createEmailSender }, { sendWeeklyDigests }] =
          await Promise.all([
            import("@eve-super-agent/db"),
            import("@eve-super-agent/email/send"),
            import("../lib/channels/digest"),
          ])
        await sendWeeklyDigests({
          db: getDb(),
          send: createEmailSender(),
          agentEmail,
          appUrl: (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, ""),
        })
      })()
    )
  },
})
