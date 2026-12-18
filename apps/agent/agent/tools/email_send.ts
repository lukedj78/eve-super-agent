import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  callService,
  connectedCaller,
  googleUrl,
  serviceFailure,
} from "../lib/connections"
import { rawEmail } from "../lib/mail"
import { askFor } from "../lib/approval-policy"

// An email from the person's own Gmail (G2). It goes only after the person says yes to exactly this email, on its card;
// no one else can approve it. A reply stays in its thread.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "gmail", "email_send")
  if (!caller) return null
  return defineTool({
    description:
      "Send an email from the person's Gmail. The person sees it on a card and must approve it; it is sent exactly as written. For a reply, pass the threadId and messageId email_read gave.",
    inputSchema: z.object({
      to: z.string().min(3).max(500).describe("Addresses, comma separated."),
      cc: z.string().max(500).optional(),
      subject: z.string().min(1).max(200),
      body: z.string().min(1).max(20_000),
      threadId: z.string().max(100).optional(),
      messageId: z.string().max(300).optional(),
    }),
    // It goes out in the person's name: a send, which the approval policy (H4) asks about by default.
    approval: askFor(
      "send",
      ({ input }) =>
        `Send this email from your Gmail to ${input.to}${input.cc ? ` (cc ${input.cc})` : ""}?\n\nSubject: ${input.subject}\n\n${input.body}`
    ),
    async execute({ to, cc, subject, body, threadId, messageId }) {
      try {
        const sent = (await callService(
          caller,
          "gmail",
          googleUrl("gmail.googleapis.com", "/gmail/v1/users/me/messages/send"),
          {
            body: {
              raw: rawEmail({ to, cc, subject, body, inReplyTo: messageId }),
              ...(threadId ? { threadId } : {}),
            },
          }
        )) as { id?: string }
        return { ok: true, sent: true, id: sent.id }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
