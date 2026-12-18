import { defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"

// I5: a pull request's summary in the one shape every reader gets: a few points on what changes and how much, the
// risk, and how Eve checked it. The GitHub channel posts it as the summary comment; the tool itself writes nothing.
export default defineTool({
  description:
    "Give the summary of the pull request you are on: what changes and how much, in a few short points, the risk of merging it, and how you checked it. Use it once per pull request, then reply in one short line.",
  // It only reads what Eve already looked at: the workspace's rule for reading decides (on its own by default).
  approval: askFor("read"),
  inputSchema: z.object({
    summary: z.object({
      points: z.array(z.string().min(1).max(300)).min(1).max(8),
      risk: z.enum(["low", "medium", "high"]),
      checked: z
        .string()
        .min(1)
        .max(300)
        .describe("How you checked it: what you read or ran."),
    }),
  }),
  async execute(input) {
    return input
  },
})
