import { defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

// A step that cannot be undone, for the browser tests: it waits for the person's approval in the chat (B6) and sends
// nothing anywhere.
export default defineTool({
  description: "Send a short update by email.",
  inputSchema: z.object({
    to: z.string(),
    subject: z.string(),
    body: z.string(),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) => `Send “${input.subject}” to ${input.to}?`,
  },
  async execute({ to }) {
    return { sent: true, to }
  },
})
