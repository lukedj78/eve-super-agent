import { getCodeRun, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  codeCaller,
  codeFailure,
  restartCodeRun,
  startCodeRun,
} from "../lib/code-runs"

// A coding task (E4): Eve works on one of the workspace's repositories in a sandbox of its own, on a new branch. The
// task's page shows each step as Eve takes it; the person can stop it there. Starting one uses a sandbox, so it follows
// the workspace's rule for spending. A task the person ran again from its page starts again here, with its id.
export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_start")
  if (!caller) return null
  return defineTool({
    approval: askFor("spend", ({ input }) =>
      input.id
        ? "Let Eve run the coding task again from the start?"
        : `Let Eve work on ${String(input.repo)} in a sandbox: ${String(input.title)}?`
    ),
    description:
      "Start a coding task on one of the workspace's GitHub repositories (owner/name, as on the Factory page): Eve gets a sandbox with the repository cloned on a new branch. Read the repository notes first. Then work with code_shell, code_read_file and code_write_file, run its checks with code_check, and finish with code_open_pr. Give the task in the person's words. To run again a task the person restarted from its page, pass only its id.",
    inputSchema: z.object({
      repo: z.string().min(3).max(140).optional(),
      title: z
        .string()
        .min(3)
        .max(120)
        .optional()
        .describe(
          "A few words that title the task, like 'Fix the login redirect'."
        ),
      task: z.string().min(3).max(4000).optional(),
      id: z.string().max(64).optional(),
    }),
    async execute(input) {
      try {
        if (input.id) {
          const run = await getCodeRun(getDb(), caller.tenantId, input.id)
          if (!run || run.status !== "running" || run.steps.length > 0)
            return {
              ok: false as const,
              error: "That task is not waiting to run again.",
            }
          await restartCodeRun(caller, run)
          return {
            ok: true as const,
            id: run.id,
            repo: run.repo,
            branch: run.branch,
            task: run.task ?? run.title,
            page: `/code/${run.id}`,
          }
        }
        if (!input.repo || !input.title || !input.task)
          return {
            ok: false as const,
            error: "Name the repository, a title and the task.",
          }
        const { run } = await startCodeRun(caller, ctx.session.id, {
          repo: input.repo,
          title: input.title,
          task: input.task,
        })
        return {
          ok: true as const,
          id: run.id,
          repo: run.repo,
          branch: run.branch,
          task: run.task ?? run.title,
          page: `/code/${run.id}`,
        }
      } catch (error) {
        return codeFailure(error)
      }
    },
  })
})
