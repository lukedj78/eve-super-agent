import { defineTool } from "eve/tools"
import { z } from "zod"

// The documents a reply rests on, for the browser tests: the shape `search_knowledge` returns, so the chat draws the
// evidence under the reply (B5). One source opens in the app, one on an https page.
export default defineTool({
  description: "Find the documents that answer a question.",
  inputSchema: z.object({ question: z.string() }),
  execute() {
    const app = (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")
    return {
      found: 2,
      sources: [
        {
          n: 1,
          title: "Refund policy",
          where: "Policies · v3",
          url: `${app}/en/knowledge/documents/refund-policy`,
        },
        {
          n: 2,
          title: "Store credit terms",
          where: "Help centre · v1",
          url: "https://help.example.com/store-credit",
        },
      ],
    }
  },
})
