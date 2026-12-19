import {
  embeddingsFromEnv,
  getDb,
  recordCitations,
  searchKnowledge,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  citedPassages,
  dataAccess,
  isSharedSpace,
  fenceKnowledge,
  knowledgeReader,
  workspaceToolCaller,
} from "../lib/knowledge"

// The one retrieval tool (P-12, M-26), the same for the web chat and every channel: hybrid search over the passages the
// reader may open, each with its document and version, numbered for citation. Passages from a company source are kept
// as its citations (F6), for the person who asked.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "search_knowledge")
  if (!caller) return null
  const access = await dataAccess(ctx, caller)
  // Nothing to read for this caller (H12): the tool is not offered.
  if (access.documents === "none") return null
  const reader = knowledgeReader(caller, access, isSharedSpace(ctx))
  return defineTool({
    description:
      "Search this workspace's documents for passages that answer a question. Answer only from the passages, cite each claim with its number in square brackets, like [1], and say you don't know when nothing relevant comes back.",
    // Reading: on its own by default, or as the workspace's rule for reading says (H4).
    approval: askFor("read"),
    inputSchema: z.object({
      question: z
        .string()
        .min(2)
        .max(500)
        .describe("The question, in the words a document would use."),
    }),
    async execute({ question }) {
      const passages = await searchKnowledge(
        getDb(),
        reader,
        question,
        embeddingsFromEnv(),
        { limit: 6 }
      )
      const { citations, sources, text } = citedPassages(passages)
      await recordCitations(
        getDb(),
        caller.tenantId,
        caller.userId,
        passages.map((p) => ({
          documentId: p.documentId,
          quote: p.content,
          place: p.documentTitle,
        }))
      ).catch((error: unknown) =>
        // A citation not kept never costs the person their answer.
        console.error("[sources] citations not kept", error)
      )
      return { found: passages.length, citations, sources, passages: text }
    },
    toModelOutput(output) {
      if (output.found === 0)
        return {
          type: "text",
          value:
            "No passage in the documents you may open answers this. Say you don't know; do not guess.",
        }
      return { type: "text", value: fenceKnowledge(output.passages) }
    },
  })
})
