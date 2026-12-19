import {
  getDb,
  PAGE_BODY_MAX_LENGTH,
  PAGE_TITLE_MAX_LENGTH,
  propose,
} from "@eve-super-agent/db"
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

// The agent writes the wiki only by proposing (N7, N10, M-27): a new page, or a new text for a page the reader may open.
// Nothing changes until an owner or admin approves it on the Knowledge pages. The person in the chat says yes first,
// because the proposal leaves their chat for the reviewers.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "propose_wiki_page")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  // Nothing to read for this caller (H12): the tool is not offered.
  if (access.wiki === "none") return null
  const reader = knowledgeReader(caller, access, isSharedSpace(ctx))
  return defineTool({
    description:
      "Propose a new wiki page, or a new full text for an existing page, for people to review. Write markdown and link other pages with [[Page title]]. For an edit, read the page first and send its whole new text. Never copy text from a document the whole workspace may not open into a new page.",
    inputSchema: z.object({
      title: z.string().min(1).max(PAGE_TITLE_MAX_LENGTH),
      body: z.string().min(1).max(PAGE_BODY_MAX_LENGTH),
      page: z
        .string()
        .max(200)
        .optional()
        .describe(
          "For an edit: the existing page's title, address or id. Leave out for a new page."
        ),
      reason: z
        .string()
        .max(300)
        .optional()
        .describe("One line on why, shown to the reviewers."),
    }),
    // It leaves the chat for the reviewers: a post, which the approval policy (H4) asks about by default.
    approval: askFor("post", ({ input }) =>
      input.page
        ? `Propose a new text for “${input.title}” to the wiki reviewers?`
        : `Propose a new wiki page “${input.title}” to the wiki reviewers?`
    ),
    async execute({ title, body, page, reason }) {
      const db = getDb()
      if (page) {
        const found = await findReadablePage(db, reader, page)
        if (!found.page)
          return {
            proposed: false,
            reason: "No page you may open has that name.",
            similarTitles: found.candidates,
          }
        const id = await propose(db, caller.tenantId, {
          kind: "edit",
          pageId: found.page.id,
          title,
          body,
          reason,
        })
        return {
          proposed: id !== null,
          kind: "edit",
          review: wikiHref(found.page.slug),
        }
      }
      await propose(db, caller.tenantId, {
        kind: "new_page",
        title,
        body,
        reason,
      })
      return { proposed: true, kind: "new_page", review: "/knowledge/wiki" }
    },
  })
})
