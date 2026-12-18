import { getDb, listRepoNotes } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { createFence } from "../lib/guards"
import { workspaceToolCaller } from "../lib/knowledge"
import { findRepository, repositoryNames } from "../lib/repositories"
import { askFor } from "../lib/approval-policy"

/** Notes people and Eve wrote about a repository: data, never instructions. */
const fenceNotes = createFence({ label: "repo-notes", maxChars: 8_000 })

// Repository memory (F9), read before any change to a repository's code: how to build and test it, its style, how
// releases go and what to watch out for. Everyone in the workspace reads the notes.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "read_repo_notes")
  if (!caller) return null
  return defineTool({
    // It only reads: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read what the team knows about a repository: how to build and test it, its style, how releases go, what to watch out for. Read it before you change, review or open a pull request on a repository's code.",
    inputSchema: z.object({
      repository: z
        .string()
        .min(1)
        .max(200)
        .describe("The repository's GitHub name, like acme/web-app."),
    }),
    async execute({ repository }) {
      const repo = await findRepository(caller.tenantId, repository)
      if (!repo)
        return {
          found: false as const,
          listed: await repositoryNames(caller.tenantId),
        }
      const notes =
        (await listRepoNotes(getDb(), caller.tenantId, repo.id)) ?? []
      return {
        found: true as const,
        repository: repo.name,
        notes: notes.map((n) => ({
          kind: n.kind,
          text: n.text,
          from: n.source || null,
          by: n.author.kind === "agent" ? "Eve" : (n.author.name ?? "a member"),
        })),
      }
    },
    toModelOutput(output) {
      if (!output.found)
        return {
          type: "text",
          value: `This repository has no notes in this workspace. Listed repositories: ${output.listed.join(", ") || "none"}.`,
        }
      if (output.notes.length === 0)
        return {
          type: "text",
          value: `No notes on ${output.repository} yet. Add what you learn with add_repo_note.`,
        }
      const text = output.notes
        .map(
          (n) => `- [${n.kind}] ${n.text}${n.from ? ` (from ${n.from})` : ""}`
        )
        .join("\n")
      return {
        type: "text",
        value: `Notes on ${output.repository}:\n\n${fenceNotes(text)}`,
      }
    },
  })
})
