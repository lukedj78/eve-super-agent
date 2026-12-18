import { defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

// The channel tests' stand-in for the step that needs a person (I6): opening the pull request. Nothing is opened.
export default defineTool({
  description:
    "Open the pull request for the change, after a person's approval.",
  inputSchema: z.object({ branch: z.string() }),
  approval: { request: always(), prompt: () => "Open the pull request?" },
  async execute({ branch }) {
    return { opened: branch }
  },
})
