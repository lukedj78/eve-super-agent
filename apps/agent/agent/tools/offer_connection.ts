import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { appsToOffer } from "../lib/app-offers"
import { askFor } from "../lib/approval-policy"

// Connecting an app from the chat (B7, US-3): when what the person asks needs one of their apps and it is not
// connected, Eve offers it instead of guessing. The web chat draws the card from the output: what Eve will and will
// not be able to do with the app, Connect (the app's own sign-in, in a tab of its own) and Skip. Once connected, the
// chat says so for the person and Eve goes on. Offered only in the person's own web chat, and only the apps they have
// not connected; the call ends the turn, since the next step is theirs.
export default defineDynamic(async (ctx) => {
  const apps = await appsToOffer(ctx, "offer_connection")
  const [first, ...rest] = apps
  if (!first) return null
  return defineTool({
    // It only shows a card; connecting is the person's own sign-in with the app.
    approval: askFor("read"),
    description:
      "Offer the person to connect one of their apps when what they ask needs it and it is not connected yet. The chat shows a card with what you could do with the app and a Connect button. Give the reason in one short sentence. Call it last: it ends your turn, and the chat tells you when the app is connected or skipped.",
    inputSchema: z.object({
      service: z.enum([first, ...rest]),
      reason: z.string().min(1).max(200),
    }),
    endsTurn: true,
    execute({ service, reason }) {
      return { ui: "connect", service, reason }
    },
  })
})
