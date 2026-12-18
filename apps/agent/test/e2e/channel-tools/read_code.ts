import { defineTool } from "eve/tools"
import { z } from "zod"

// The channel tests' stand-in for reading the repository (I5): the code an answer rests on.
export default defineTool({
  description: "Read the lines of code that answer a question.",
  inputSchema: z.object({ question: z.string() }),
  async execute() {
    return {
      quote: {
        file: "app/refunds/policy.ts",
        startLine: 12,
        lines: [
          "export const REFUND_DAYS = 5",
          "// working days, from the order",
        ],
        url: "https://github.com/acme/web/blob/abc123/app/refunds/policy.ts#L12-L13",
      },
    }
  },
})
