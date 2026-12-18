import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The channels eval's agent: the real channels, auth and instructions (agent/), with a scripted mock model so nothing is
// spent. A message with one of the words below makes the model call one tool, then answer: SOURCES reads documents and
// cites them (I1), QUIET stays quiet (I1), REFUND asks for an approval (I2), CODE makes a change (I8). Anything else is
// echoed back.
const CALLS: Record<string, { name: string; input: unknown }> = {
  SOURCES: { name: "read_documents", input: { question: "refunds" } },
  QUIET: { name: "no_reply", input: { reason: "For the team." } },
  REFUND: {
    name: "send_refund",
    input: {
      order: "#4821",
      approval: {
        title: "Refund order #4821",
        details: [
          { label: "Customer", value: "Marta Rossi" },
          { label: "Amount", value: "129.00 EUR" },
        ],
        approvers: "the support leads",
        expiresAt: "2026-12-19T16:00:00.000Z",
      },
    },
  },
  CODE: { name: "change_code", input: { request: "Fix the copy" } },
}

export default defineAgent({
  model: mockModel(({ lastUserMessage, toolResults }) => {
    const word = /\b(SOURCES|QUIET|REFUND|CODE)\b/.exec(
      lastUserMessage ?? ""
    )?.[1]
    if (word && toolResults.length === 0) return { toolCalls: [CALLS[word]!] }
    if (word === "SOURCES")
      return "Refunds take 5 working days [1], by the handbook [2]."
    if (word === "REFUND") return "Refund sent."
    if (word === "CODE") return "Here is the change."
    return `echo: ${(lastUserMessage ?? "").slice(-80)}`
  }),
  defaultTools: false,
})
