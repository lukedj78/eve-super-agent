import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The agent of the browser tests (apps/web/e2e): the real channel and auth (agent/), with a mock model that answers with the last
// message and some markdown, so a test can read its own words back and nothing is spent. A message that starts with a word
// below makes the model call one tool first, so the tests see what the chat draws for it: ASK a question (B8), SEND an
// update that waits for approval (B6), REMEMBER a fact (B12, with "Ask before saving" on), CHECK a call that fails (B5).
const calls: Record<string, (rest: string) => { name: string; input: unknown }> = {
  ASK: (rest) => ({
    name: "ask_question",
    input: {
      question: rest || "When should the launch go out?",
      options: [
        { label: "This week", description: "Ship on Friday with what is ready." },
        { label: "Next week", description: "Wait for the last review." },
      ],
    },
  }),
  SEND: (rest) => ({
    name: "send_update",
    input: {
      to: "team@example.com",
      subject: rest || "Launch update",
      body: "Hi all, the launch is on track for Friday. The landing page is done, the pricing review is booked for Wednesday and the press note goes out on Thursday morning.",
    },
  }),
  REMEMBER: (rest) => ({
    name: "memory__remember",
    input: { text: rest || "Prefers updates on Monday mornings", category: "preferences" },
  }),
  CHECK: (rest) => ({ name: "check_stock", input: { item: rest || "linen sets" } }),
}

export default defineAgent({
  model: mockModel(({ userMessages, messages, toolResults }) => {
    const last = userMessages.at(-1) ?? ""
    // After a tool ran (or was refused or answered), the reply says so and the turn ends.
    if (messages.at(-1)?.role === "tool") {
      const result = toolResults.at(-1)
      return `Done: ${JSON.stringify(result?.output ?? null)}`
    }
    const [word, ...rest] = last.trim().split(" ")
    const call = calls[word ?? ""]
    if (call) return { toolCalls: [call(rest.join(" "))] }
    return `You asked: ${last}\n\n- **First** point\n- Second point\n\n\`\`\`ts\nconst answer = 42\n\`\`\``
  }),
  defaultTools: false,
})
