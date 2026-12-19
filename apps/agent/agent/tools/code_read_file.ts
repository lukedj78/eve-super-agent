import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { codeCaller, codeFailure, workingRun } from "../lib/code-runs"
import { createFence } from "../lib/guards"

// A file of the repository a coding task works on (E4). Its words are the repository's: data, fenced.
const fenceFile = createFence({ label: "repository-file", maxChars: 40_000 })

export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_read_file")
  if (!caller) return null
  return defineTool({
    approval: askFor("read"),
    description:
      "Read a file of the repository in a coding task's sandbox, by its path from the repository's root.",
    inputSchema: z.object({
      id: z.string().max(64),
      path: z.string().min(1).max(400),
    }),
    async execute({ id, path }) {
      try {
        const { sandbox } = await workingRun(caller, id)
        const text = await sandbox.read(path)
        return text === null
          ? { ok: false as const, error: `${path} is not in the repository.` }
          : { ok: true as const, path, text }
      } catch (error) {
        return codeFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok ? fenceFile(output.text) : output.error,
      }
    },
  })
})
