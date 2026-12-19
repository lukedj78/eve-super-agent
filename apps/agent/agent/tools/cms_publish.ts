import { approverName, getContentDraft, getDb, markDraftPublished } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { clock } from "../lib/clock"
import { CmsError, cmsKind, cmsName, publishPiece } from "../lib/cms"
import { workspaceToolCaller } from "../lib/knowledge"

// Publishing drafts Eve wrote (E8) to the company's CMS (E9), as the chat's publication card: where they go, each piece
// new or changed, approved under the workspace's rule for posting. The version on the card is the one that goes out: a
// draft revised after the card was drawn is refused. Pieces go out in order and the first failure stops the rest, which
// stay unpublished; the card then says who approved, when, and what went out.
export default defineDynamic(async (ctx) => {
  if (!cmsKind()) return null
  const caller = await workspaceToolCaller(ctx, "cms_publish")
  if (!caller) return null
  const destination = cmsName()
  return defineTool({
    approval: askFor("post", ({ input }) => {
      const items = (input as { items?: unknown[] }).items ?? []
      return `Let Eve publish ${items.length === 1 ? "this piece" : `these ${items.length} pieces`} to ${destination}?`
    }),
    description: `Publish drafts you saved with save_draft to ${destination}, the company's CMS. List each draft by its id, with its title as saved, what it is and its version (like "Blog post · version 3"), and whether it is new there or changed (published before). The person approves the publication on a card; never publish a draft the person has not asked to publish.`,
    inputSchema: z.object({
      ui: z
        .literal("publication")
        .describe(
          'Always "publication": the chat shows the call as the publication card.'
        ),
      destination: z
        .literal(destination)
        .describe(`Always "${destination}".`),
      items: z
        .array(
          z.object({
            draftId: z.string().min(1).max(64),
            title: z.string().min(1).max(300),
            kind: z.literal("entry"),
            icon: z.enum(["file-text", "mail"]),
            detail: z.string().min(1).max(120),
            change: z.enum(["new", "changed"]),
          })
        )
        .min(1)
        .max(10),
    }),
    async execute({ items }, toolCtx) {
      const db = getDb()
      const drafts = await Promise.all(
        items.map((item) => getContentDraft(db, caller.tenantId, item.draftId))
      )
      const missing = items.find((item, index) => {
        const draft = drafts[index]
        return !draft || draft.title !== item.title
      })
      if (missing)
        throw new CmsError(
          `There is no saved draft "${missing.title}" with that id: list each draft by its id and its title as saved.`
        )
      const stale = items.find((item, index) => {
        const version = /version\s+(\d+)/i.exec(item.detail)?.[1]
        return version && Number(version) !== drafts[index]!.version
      })
      if (stale)
        throw new CmsError(
          `"${stale.title}" changed since the card was drawn: ask again with its version now.`
        )
      const results: ("published" | "failed" | "not-published")[] = []
      let failure: string | undefined
      for (const [index, item] of items.entries()) {
        const draft = drafts[index]!
        if (failure) {
          results.push("not-published")
          continue
        }
        try {
          const ref = await publishPiece({
            id: draft.id,
            title: draft.title,
            kind: draft.kind,
            version: draft.version,
            body: draft.body,
            ref: draft.publishedRef,
          })
          await markDraftPublished(db, caller.tenantId, draft.id, {
            ref,
            version: draft.version,
          })
          results.push("published")
        } catch (error) {
          if (!(error instanceof CmsError)) console.error("[cms]", error)
          results.push("failed")
          const rest = items.length - index - 1
          const reason =
            error instanceof CmsError
              ? error.message.replace(/([^.!?])$/, "$1.")
              : "the CMS could not take it."
          failure = `"${item.title}" did not publish: ${reason}${rest ? ` The ${rest === 1 ? "piece after it was" : `${rest} pieces after it were`} not published.` : ""}`
        }
      }
      return {
        ok: !failure,
        ui: "publication-result" as const,
        items: items.map((item, index) => ({
          title: item.title,
          kind: item.kind,
          icon: item.icon,
          detail: item.detail,
          change: drafts[index]!.publishedRef
            ? ("changed" as const)
            : ("new" as const),
          result: results[index]!,
        })),
        decided: {
          by: await approverName(db, caller.tenantId, toolCtx.callId, caller.userId),
          at: clock(toolCtx.session.auth.current?.attributes.timezone),
        },
        ...(failure ? { failure } : {}),
      }
    },
    toModelOutput(output) {
      const published = output.items.filter((item) => item.result === "published")
      return {
        type: "text",
        value: output.failure
          ? `${output.failure} Published: ${published.map((item) => item.title).join(", ") || "nothing"}. The card shows it; say it in one sentence.`
          : `Published to ${destination}: ${published.map((item) => item.title).join(", ")}. The card shows it; confirm in one short sentence.`,
      }
    },
  })
})
