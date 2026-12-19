import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  callService,
  connectedCaller,
  fenceService,
  googleUrl,
  serviceFailure,
} from "../lib/connections"
import { askFor } from "../lib/approval-policy"

type Event = {
  id?: string
  summary?: string
  location?: string
  htmlLink?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
  attendees?: { email?: string; responseStatus?: string }[]
}

// The person's own calendar (G2): what is on it between two moments. What comes back is data.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "calendar", "calendar_events")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "List the events on the person's Google Calendar between two moments (ISO 8601 with a time zone offset). Use it to find free time or what is coming up.",
    inputSchema: z.object({
      from: z.string().datetime({ offset: true }),
      to: z.string().datetime({ offset: true }),
    }),
    async execute({ from, to }) {
      try {
        const query = new URLSearchParams({
          timeMin: from,
          timeMax: to,
          singleEvents: "true",
          orderBy: "startTime",
          maxResults: "50",
        })
        const list = (await callService(
          caller,
          "calendar",
          googleUrl(
            "www.googleapis.com",
            `/calendar/v3/calendars/primary/events?${query}`
          )
        )) as { items?: Event[] }
        const events = (list.items ?? []).map((event) => ({
          id: event.id,
          title: event.summary ?? "",
          start: event.start?.dateTime ?? event.start?.date ?? "",
          end: event.end?.dateTime ?? event.end?.date ?? "",
          location: event.location ?? "",
          attendees: (event.attendees ?? []).map((a) => a.email).join(", "),
          link: event.htmlLink ?? "",
        }))
        return { ok: true, count: events.length, events: fenceService(events) }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
