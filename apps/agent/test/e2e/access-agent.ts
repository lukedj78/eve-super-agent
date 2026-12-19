import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The access eval's agent (H8, H12, H10): the real channels and auth with a scripted mock model. A message with ACCESS calls
// what_i_may_read once and posts what it returned; an alert in a watched channel follows the runbook it is given,
// through draft_alert_reply when the channel takes drafts; anything else is echoed back.
export default defineAgent({
  model: mockModel(({ lastUserMessage, messages, toolResults }) => {
    const message = lastUserMessage ?? ""
    // H10: an alert in a watched channel, with the runbook as guidance.
    const prompt = messages.map((m) => m.text).join("\n")
    if (prompt.includes("a channel you watch for alerts")) {
      if (prompt.includes("Draft replies only")) {
        if (toolResults.length === 0)
          return {
            toolCalls: [
              {
                name: "draft_alert_reply",
                input: { reply: "Disk full on db-1, cleaning logs." },
              },
            ],
          }
        return toolResults[0]!.isError
          ? "nothing posted"
          : "Disk full on db-1, cleaning logs."
      }
      return `Investigating: ${message.slice(-60)}`
    }
    if (/\bACCESS\b/.test(message) && toolResults.length === 0)
      return { toolCalls: [{ name: "what_i_may_read", input: {} }] }
    if (toolResults.length > 0)
      return `may read: ${JSON.stringify(toolResults[0]!.output)}`
    return `echo: ${message.slice(-80)}`
  }),
  defaultTools: false,
})
