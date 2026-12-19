import { getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  dataAccess,
  isSharedSpace,
  fenceKnowledge,
  findReadablePage,
  knowledgeReader,
  wikiHref,
  workspaceToolCaller,
} from "../lib/knowledge"

// Reads one wiki page the reader may open (N8): its text, links, backlinks and the documents it was written from.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "read_wiki_page")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  // Nothing to read for this caller (H12): the tool is not offered.
  if (access.wiki === "none") return null
  const reader = knowledgeReader(caller, access, isSharedSpace(ctx))
  return defineTool({
    description:
      "Read a page of this workspace's wiki by its title, address or id: its text, the pages it links to and from, and the documents it was written from. Cite the page by its title when you use it.",
    // Reading: on its own by default, or as the workspace's rule for reading says (H4).
    approval: askFor("read"),
    inputSchema: z.object({
      page: z.string().min(1).max(200).describe("Title, address or id."),
    }),
    async execute({ page }) {
      const found = await findReadablePage(getDb(), reader, page)
      if (!found.page)
        return {
          found: false as const,
          similarTitles: found.candidates,
        }
      const p = found.page
      return {
        found: true as const,
        id: p.id,
        title: p.title,
        status: p.status,
        href: wikiHref(p.slug),
        version: p.currentVersion,
        stale: p.stale,
        pendingProposals: p.pending,
        tags: p.tags,
        linksTo: p.links.map((l) => ({
          title: l.title,
          written: l.page !== null,
        })),
        linkedFrom: p.backlinks.map((b) => b.title),
        sources: p.sources.map((s) => ({
          title: s.title,
          version: s.version,
          currentVersion: s.currentVersion,
        })),
        body: fenceKnowledge(p.body),
      }
    },
  })
})
