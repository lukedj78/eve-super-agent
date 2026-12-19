import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  apiBase,
  callService,
  connectedCaller,
  fenceService,
  serviceFailure,
} from "../lib/connections"
import { askFor } from "../lib/approval-policy"

type Result = {
  object?: string
  url?: string
  last_edited_time?: string
  properties?: Record<
    string,
    { type?: string; title?: { plain_text?: string }[] }
  >
  title?: { plain_text?: string }[]
}

function titleOf(result: Result): string {
  const own = result.title?.map((t) => t.plain_text ?? "").join("")
  if (own) return own
  const property = Object.values(result.properties ?? {}).find(
    (value) => value.type === "title"
  )
  return property?.title?.map((t) => t.plain_text ?? "").join("") ?? ""
}

// The Notion pages the person shared with Eve (G2), read only: find them by title.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "notion", "notion_search")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Find pages and databases in the person's Notion (only those they shared with Eve) by title. Returns titles, links and when each was last edited.",
    inputSchema: z.object({ query: z.string().min(1).max(200) }),
    async execute({ query }) {
      try {
        const found = (await callService(
          caller,
          "notion",
          `${apiBase.notion()}/v1/search`,
          {
            body: { query, page_size: 10 },
            headers: { "notion-version": "2022-06-28" },
          }
        )) as { results?: Result[] }
        const pages = (found.results ?? []).map((result) => ({
          title: titleOf(result),
          kind: result.object ?? "page",
          edited: result.last_edited_time ?? "",
          link: result.url ?? "",
        }))
        return { ok: true, count: pages.length, pages: fenceService(pages) }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
