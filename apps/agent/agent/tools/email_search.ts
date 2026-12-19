import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  callService,
  connectedCaller,
  fenceService,
  googleUrl,
  serviceFailure,
} from "../lib/connections"
import { type GmailMessage, header } from "../lib/mail"
import { askFor } from "../lib/approval-policy"

const gmail = (path: string) => googleUrl("gmail.googleapis.com", path)

// The person's own mailbox (G2), through the Gmail they connected: search it with Gmail's own query words. Only in their
// own chat, when Gmail is connected and on for this chat. What comes back is data.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "gmail", "email_search")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Search the person's Gmail with Gmail's search words (from:, to:, subject:, newer_than:7d, is:unread, has:attachment). Returns each message's id, sender, subject, date and a short snippet; read one in full with email_read.",
    inputSchema: z.object({
      query: z.string().min(1).max(300),
      max: z.number().int().min(1).max(20).optional(),
    }),
    async execute({ query, max }) {
      try {
        const list = (await callService(
          caller,
          "gmail",
          gmail(
            `/gmail/v1/users/me/messages?${new URLSearchParams({ q: query, maxResults: String(max ?? 10) })}`
          )
        )) as { messages?: { id: string }[] }
        const messages = await Promise.all(
          (list.messages ?? []).map(
            async ({ id }) =>
              (await callService(
                caller,
                "gmail",
                gmail(
                  `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`
                )
              )) as GmailMessage
          )
        )
        return {
          ok: true,
          count: messages.length,
          messages: fenceService(
            messages.map((m) => ({
              id: m.id,
              from: header(m, "From"),
              subject: header(m, "Subject"),
              date: header(m, "Date"),
              unread: m.labelIds?.includes("UNREAD") ?? false,
              snippet: m.snippet ?? "",
            }))
          ),
        }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
