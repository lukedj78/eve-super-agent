import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  callService,
  connectedCaller,
  googleUrl,
  serviceFailure,
} from "../lib/connections"
import { askFor } from "../lib/approval-policy"

// An event on the person's own calendar (G2). It is made only after the person says yes to exactly this event; guests,
// when there are any, get Google's invitation.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "calendar", "calendar_create_event")
  if (!caller) return null
  return defineTool({
    description:
      "Put an event on the person's Google Calendar, after they approve it on a card. Times are ISO 8601 with a time zone offset. Guests get an invitation.",
    inputSchema: z.object({
      title: z.string().min(1).max(200),
      start: z.string().datetime({ offset: true }),
      end: z.string().datetime({ offset: true }),
      guests: z
        .string()
        .max(1000)
        .optional()
        .describe("Guests' email addresses, comma separated."),
      location: z.string().max(300).optional(),
      description: z.string().max(5000).optional(),
    }),
    // Guests get an invitation in the person's name: a send, which the approval policy (H4) asks about by default.
    approval: askFor(
      "send",
      ({ input }) =>
        `Put "${input.title}" on your calendar, ${input.start} to ${input.end}${input.guests ? `, inviting ${input.guests}` : ""}?`
    ),
    async execute(input) {
      if (Date.parse(input.end) <= Date.parse(input.start))
        return { ok: false, reason: "The event must end after it starts." }
      try {
        const guests = (input.guests ?? "")
          .split(",")
          .map((email) => email.trim())
          .filter(Boolean)
        const made = (await callService(
          caller,
          "calendar",
          googleUrl(
            "www.googleapis.com",
            `/calendar/v3/calendars/primary/events?sendUpdates=${guests.length ? "all" : "none"}`
          ),
          {
            body: {
              summary: input.title,
              start: { dateTime: input.start },
              end: { dateTime: input.end },
              ...(input.location ? { location: input.location } : {}),
              ...(input.description ? { description: input.description } : {}),
              ...(guests.length
                ? { attendees: guests.map((email) => ({ email })) }
                : {}),
            },
          }
        )) as { id?: string; htmlLink?: string }
        return { ok: true, created: true, id: made.id, link: made.htmlLink }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
