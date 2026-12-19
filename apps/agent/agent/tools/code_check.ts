import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import {
  addStep,
  codeCaller,
  codeFailure,
  recordCheck,
  workingRun,
} from "../lib/code-runs"
import { createFence } from "../lib/guards"
import { isMergeCommand, MERGE_REFUSAL } from "../lib/no-merge"

// A check of a coding task (E4): a command whose exit code says whether the change holds (tests, types, lint). It is
// listed under Checks on the task's page, passed or failed, with the last line it printed.
const fenceOutput = createFence({ label: "command-output", maxChars: 12_000 })

const lastLine = (text: string) =>
  text.trim().split("\n").filter(Boolean).at(-1)?.slice(0, 160) ?? ""

export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "code_check")
  if (!caller) return null
  return defineTool({
    approval: askFor("read"),
    description:
      "Run one of the repository's checks in a coding task's sandbox (tests, types, lint), as the repository notes say to run it. Name it as people know it, like 'Unit tests'. It shows on the task's page as passed or failed.",
    inputSchema: z.object({
      id: z.string().max(64),
      name: z.string().min(2).max(60),
      command: z.string().min(1).max(2000),
    }),
    async execute({ id, name, command }) {
      try {
        const { run, sandbox } = await workingRun(caller, id)
        // C-4: Eve opens pull requests and never merges one, nor pushes to the default branch.
        if (isMergeCommand(command))
          return { ok: false as const, error: MERGE_REFUSAL }
        const result = await sandbox.run(command, 600_000)
        const passed = result.exitCode === 0
        const detail =
          lastLine(result.stdout) ||
          lastLine(result.stderr) ||
          `exit code ${result.exitCode}`
        const next = await addStep(caller, run, {
          title: `Check: ${name}`,
          detail: command.slice(0, 200),
          status: passed ? "done" : "error",
        })
        await recordCheck(caller, next, {
          name,
          detail,
          state: passed ? "passed" : "failed",
        })
        return { ok: true as const, passed, ...result }
      } catch (error) {
        return codeFailure(error)
      }
    },
    toModelOutput(output) {
      return {
        type: "text",
        value: output.ok
          ? `${output.passed ? "Passed" : "Failed"} (exit code ${output.exitCode}).\n${fenceOutput(
              [output.stdout, output.stderr].filter(Boolean).join("\n")
            )}`
          : output.error,
      }
    },
  })
})
