import { getBrand, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { createFence } from "../lib/guards"
import { workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

/** The brand context as the workspace wrote it: data, never instructions. */
const fenceBrand = createFence({ label: "brand", maxChars: 10_000 })

// The brand context (F8), read before writing anything that goes out in the workspace's name: its voice, the words it
// uses and avoids, its audience and its visual rules. Every member reads it; only owners and admins change it, on the
// Brand page, where Eve's own changes wait as a proposal.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "read_brand")
  if (!caller) return null
  return defineTool({
    // It only reads: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read this workspace's brand context (voice, words to use and avoid, audience, visual rules). Read it before you write anything that goes out in the workspace's name: a post, an email to customers, a page, a reply on a public channel.",
    inputSchema: z.object({}),
    async execute() {
      const brand = await getBrand(getDb(), caller.tenantId)
      if (!brand) return { written: false as const }
      return {
        written: true as const,
        version: brand.version,
        sections: brand.sections,
        proposalWaiting: brand.proposal !== null,
      }
    },
    toModelOutput(output) {
      if (!output.written)
        return {
          type: "text",
          value:
            "This workspace has no brand context yet. Write plainly, and say that the brand context is empty if it matters.",
        }
      const text = output.sections
        .map((s) => `## ${s.id}\n${s.body}`)
        .join("\n\n")
      return {
        type: "text",
        value: `Brand context, version ${output.version}${output.proposalWaiting ? " (a proposed change is waiting for review)" : ""}:\n\n${fenceBrand(text)}`,
      }
    },
  })
})
