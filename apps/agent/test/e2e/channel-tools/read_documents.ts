import { defineTool } from "eve/tools"
import { z } from "zod"

// The channel tests' stand-in for a search of the workspace's documents (I1): it returns the sources an answer cites.
export default defineTool({
  description: "Read the workspace's documents about a question.",
  inputSchema: z.object({ question: z.string() }),
  async execute() {
    return {
      found: 2,
      sources: [
        {
          n: 1,
          title: "Refund policy",
          where: "Drive · Policies",
          url: "https://docs.example.com/refunds",
        },
        { n: 2, title: "Support handbook", where: "Notion · Support" },
      ],
    }
  },
})
