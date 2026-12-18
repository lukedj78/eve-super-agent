import { defineTool } from "eve/tools"
import { z } from "zod"

// The channel tests' stand-in for a coding task in a code channel (I8): it returns where the work stands (the context
// bar) and the change it made (a diff). No repository is touched.
export default defineTool({
  description: "Make a change in the repository of this code channel.",
  inputSchema: z.object({ request: z.string() }),
  async execute() {
    return {
      code: {
        repo: "acme/web",
        branch: "eve/fix-refund-copy",
        files: 1,
        behind: 2,
        status: "passing",
      },
      change: {
        file: "app/refunds/page.tsx",
        added: 1,
        removed: 1,
        lines: [
          { kind: "context", text: "<Header>" },
          { kind: "removed", text: "  Refunds take 10 days" },
          { kind: "added", text: "  Refunds take 5 working days" },
          { kind: "context", text: "</Header>" },
        ],
      },
    }
  },
})
