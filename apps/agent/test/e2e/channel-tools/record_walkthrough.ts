import { defineTool } from "eve/tools"
import { z } from "zod"

// The channel tests' stand-in for the recording of a change (I10): the page before and after, and the walkthrough.
export default defineTool({
  description: "Record the change on screen.",
  inputSchema: z.object({ page: z.string() }),
  async execute() {
    return {
      media: {
        viewport: "1440 × 900, light",
        before: "https://media.example.com/before.png",
        after: "https://media.example.com/after.png",
        video: {
          url: "https://media.example.com/walkthrough.mp4",
          title: "The refunds page, desktop and phone",
          length: "0:48",
          covers: "the new copy and the phone layout",
        },
      },
    }
  },
})
