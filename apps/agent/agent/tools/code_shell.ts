import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { addStep, codeCaller, codeFailure, workingRun } from "../lib/code-runs"
import { createFence } from "../lib/guards"
import { isMergeCommand, MERGE_REFUSAL } from "../lib/no-merge"

// A command in a coding task's sandbox (E4), at the repository's root: what Eve runs is a step on the task's page. The
// sandbox is the task's own and holds nothing of the workspace but the repository, so a command follows the rule for
// reading. What a command prints comes from the repository and its tools: data, fenced.
const fenceOutput = createFence({ label: "command-output", maxChars: 12_000 })

export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_shell")
  if (!caller) return null
  return defineTool({
    approval: askFor("read"),
    description:
      "Run a shell command in a coding task's sandbox, at the repository's root: explore (ls, rg, git log), install, build, test. Name the step in a few words. Returns the exit code and what it printed.",
    inputSchema: z.object({
      id: z.string().max(64).describe("The coding task's id, from code_start."),
      step: z.string().min(2).max(120),
      command: z.string().min(1).max(4000),
    }),
    async execute({ id, step, command }) {
      try {
        const { run, sandbox } = await workingRun(caller, id)
        // C-4: Eve opens pull requests and never merges one, nor pushes to the default branch.
        if (isMergeCommand(command))
          return { ok: false as const, error: MERGE_REFUSAL }
        const result = await sandbox.run(command)
        await addStep(caller, run, {
          title: step,
          detail: command.slice(0, 200),
          status: result.exitCode === 0 ? "done" : "error",
        })
        return { ok: true as const, ...result }
      } catch (error) {
        return codeFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok
          ? `Exit code ${output.exitCode}.\n${fenceOutput(
              [output.stdout, output.stderr].filter(Boolean).join("\n")
            )}`
          : output.error,
      }
    },
  })
})
