import { getDb, suggestLinks } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  dataAccess,
  isSharedSpace,
  findReadablePage,
  knowledgeReader,
  wikiHref,
  workspaceToolCaller,
} from "../lib/knowledge"

// Link suggestions for a page (N8, M-31), made without a model: titles of other pages it mentions in plain words become
// pending link proposals under "Eve suggests", for a person to accept or reject one by one.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "suggest_wiki_links")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  // Nothing to read for this caller (H12): the tool is not offered.
  if (access.wiki === "none") return null
  const reader = knowledgeReader(caller, access, isSharedSpace(ctx))
  return defineTool({
    description:
      "Suggest [[links]] on a wiki page to the other pages it mentions in plain words. The suggestions wait on the page for a person to accept or reject.",
    inputSchema: z.object({
      page: z.string().min(1).max(200).describe("Title, address or id."),
    }),
    // Suggestions only wait on the page: nothing changes until a person accepts one, so it runs like a read.
    approval: askFor("read"),
    async execute({ page }) {
      const db = getDb()
      const found = await findReadablePage(db, reader, page)
      if (!found.page)
        return { suggested: false, similarTitles: found.candidates }
      const pending = await suggestLinks(db, reader, found.page.id)
      return { suggested: true, pending, review: wikiHref(found.page.slug) }
    },
  })
})
