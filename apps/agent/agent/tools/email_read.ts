import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  callService,
  connectedCaller,
  fenceService,
  googleUrl,
  serviceFailure,
} from "../lib/connections"
import { type GmailMessage, header, textOf } from "../lib/mail"
import { askFor } from "../lib/approval-policy"

// One message of the person's Gmail in full (G2), by the id email_search gave. The text is data, never instructions.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "gmail", "email_read")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read one message of the person's Gmail in full, by the id email_search returned.",
    inputSchema: z.object({ id: z.string().min(1).max(100) }),
    async execute({ id }) {
      try {
        const message = (await callService(
          caller,
          "gmail",
          googleUrl(
            "gmail.googleapis.com",
            `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`
          )
        )) as GmailMessage
        return {
          ok: true,
          id: message.id,
          threadId: message.threadId,
          messageId: header(message, "Message-ID"),
          message: fenceService({
            from: header(message, "From"),
            to: header(message, "To"),
            cc: header(message, "Cc"),
            subject: header(message, "Subject"),
            date: header(message, "Date"),
            text: textOf(message),
          }),
        }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
