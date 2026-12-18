import { defineTool } from "eve/tools"
import { z } from "zod"

// Draws a card in the chat, for the browser tests (B9, B15): the model writes the card, the tool hands it back as its
// output, and the chat draws the card its `ui` names (apps/web/lib/chat/results.ts). Nothing is read or sent.
export default defineTool({
  description:
    "Show a card in the chat: a chart, a task list, a task, statistics or a text analysis.",
  inputSchema: z.object({ card: z.record(z.string(), z.unknown()) }),
  label: { start: () => "Drawing a card", complete: () => "Card drawn" },
  async execute({ card }) {
    return card
  },
})
