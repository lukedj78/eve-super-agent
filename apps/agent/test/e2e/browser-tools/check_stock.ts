import { defineTool } from "eve/tools"
import { z } from "zod"

// A call that fails, for the browser tests: the chat says what failed in words (B5).
export default defineTool({
  description: "Check how many of an item are in stock.",
  inputSchema: z.object({ item: z.string() }),
  async execute() {
    throw new Error("The stock service did not answer")
  },
})
