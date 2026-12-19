import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { addStep, codeCaller, codeFailure, workingRun } from "../lib/code-runs"

// A file Eve writes in a coding task's sandbox (E4): a step on the task's page. Nothing leaves the sandbox until
// code_open_pr, which follows the workspace's rule for pull requests.
export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_write_file")
  if (!caller) return null
  return defineTool({
    approval: askFor("read"),
    description:
      "Write a whole file of the repository in a coding task's sandbox (create or replace it), by its path from the repository's root. To change a few lines, read the file first and write it back whole.",
    inputSchema: z.object({
      id: z.string().max(64),
      path: z.string().min(1).max(400),
      content: z.string().max(200_000),
    }),
    async execute({ id, path, content }) {
      try {
        const { run, sandbox } = await workingRun(caller, id)
        await sandbox.write(path, content)
        await addStep(caller, run, { title: `Edit ${path}`, status: "done" })
        return { ok: true as const, path }
      } catch (error) {
        return codeFailure(error)
      }
    },
  })
})
