import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  codeCaller,
  codeFailure,
  openPullRequest,
  workingRun,
} from "../lib/code-runs"

// The end of a coding task (E4): Eve commits what it changed, pushes the task's branch and opens a draft pull request,
// under the workspace's rule for pull requests. The task's page shows the diff and the pull request; the person marks
// it ready there. Eve never merges.
export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_open_pr")
  if (!caller) return null
  return defineTool({
    approval: askFor(
      "pr",
      ({ input }) =>
        `Let Eve open a draft pull request: ${String(input.title)}?`
    ),
    description:
      "Finish a coding task: commit the changes in its sandbox, push its branch and open a draft pull request with a title and a body (what changes, why, and how you checked it). Run the checks first.",
    inputSchema: z.object({
      id: z.string().max(64),
      title: z.string().min(3).max(200),
      body: z.string().min(1).max(20_000),
    }),
    async execute({ id, title, body }) {
      try {
        const { run, sandbox } = await workingRun(caller, id)
        const pull = await openPullRequest(caller, run, sandbox, {
          title,
          body,
        })
        return {
          ok: true as const,
          id: run.id,
          number: pull.number,
          files: pull.files,
          added: pull.added,
          removed: pull.removed,
          page: `/code/${run.id}`,
          url: pull.url,
        }
      } catch (error) {
        return codeFailure(error)
      }
    },
  })
})
