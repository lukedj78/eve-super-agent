import { defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

// Work Eve asks about before it does it, for the browser tests (E7, E9, E11): the input is the card the chat draws for
// the approval (`ui` and its fields), and `outcome` is what the work returns once approved. Nothing runs, is published
// or bought anywhere.
export default defineTool({
  description: "Do a piece of work that needs the person's approval first.",
  inputSchema: z
    .object({ ui: z.string(), outcome: z.record(z.string(), z.unknown()) })
    .passthrough(),
  approval: {
    request: always(),
    prompt: () => "Approve this work?",
  },
  async execute({ outcome }) {
    return outcome
  },
})
