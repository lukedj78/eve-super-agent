import {
  addRepoNote,
  getDb,
  REPO_NOTE_KINDS,
  RepoInputError,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { workspaceToolCaller } from "../lib/knowledge"
import { findRepository, repositoryNames } from "../lib/repositories"
import { askFor } from "../lib/approval-policy"

// Eve adds what it learns about a repository as it works on it (F9): one thing per note, with where it came from. The
// note shows on the repository's page as written by Eve, and owners and admins edit or remove it there.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "add_repo_note")
  if (!caller) return null
  return defineTool({
    // It changes notes the whole team reads: a post, which the approval policy (H4) asks about by default.
    approval: askFor("post"),
    description:
      "Write down one thing you learned about a repository while working on it, so the team and you know it next time: a build or test command, a style rule, a release step, a trap. Only what will stay true; never a secret.",
    inputSchema: z.object({
      repository: z
        .string()
        .min(1)
        .max(200)
        .describe("The repository's GitHub name, like acme/web-app."),
      kind: z.enum(REPO_NOTE_KINDS),
      text: z.string().min(1).max(280),
      from: z
        .string()
        .max(80)
        .optional()
        .describe("Where you learned it: a pull request, a run, a file."),
    }),
    async execute({ repository, kind, text, from }) {
      const repo = await findRepository(caller.tenantId, repository)
      if (!repo)
        return {
          added: false,
          reason:
            "This repository is not listed in the workspace; an owner or admin adds it on the Repository memory page.",
          listed: await repositoryNames(caller.tenantId),
        }
      try {
        const id = await addRepoNote(
          getDb(),
          caller.tenantId,
          repo.id,
          { userId: caller.userId, agent: true },
          { kind, text, source: from ?? "A chat with Eve" }
        )
        return { added: id !== null, repository: repo.name }
      } catch (error) {
        if (error instanceof RepoInputError)
          return { added: false, reason: `The ${error.message} is not valid.` }
        throw error
      }
    },
  })
})
