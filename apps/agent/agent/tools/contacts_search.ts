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

type Person = {
  names?: { displayName?: string }[]
  emailAddresses?: { value?: string }[]
  phoneNumbers?: { value?: string }[]
  organizations?: { name?: string; title?: string }[]
}

// The person's own Google Contacts (G2), read only: find someone's address or number by name.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "contacts", "contacts_search")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Find people in the person's Google Contacts by name, email or company. Returns names, email addresses, phone numbers and where they work.",
    inputSchema: z.object({ query: z.string().min(1).max(100) }),
    async execute({ query }) {
      try {
        const found = (await callService(
          caller,
          "contacts",
          googleUrl(
            "people.googleapis.com",
            `/v1/people:searchContacts?${new URLSearchParams({ query, readMask: "names,emailAddresses,phoneNumbers,organizations", pageSize: "10" })}`
          )
        )) as { results?: { person?: Person }[] }
        const people = (found.results ?? []).map(({ person }) => ({
          name: person?.names?.[0]?.displayName ?? "",
          emails: (person?.emailAddresses ?? []).map((e) => e.value),
          phones: (person?.phoneNumbers ?? []).map((p) => p.value),
          company: person?.organizations?.[0]?.name ?? "",
          title: person?.organizations?.[0]?.title ?? "",
        }))
        return { ok: true, count: people.length, people: fenceService(people) }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
