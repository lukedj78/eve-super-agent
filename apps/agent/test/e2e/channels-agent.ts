import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The channels eval's agent: the real channels, auth and instructions (agent/), with a scripted mock model so nothing is
// spent. A message with one of the words below makes the model call one tool, then answer: SOURCES reads documents and
// cites them (I1), QUIET stays quiet (I1), REFUND asks for an approval (I2), CODE makes a change (I8), SUMMARY sums up a
// pull request and QUOTE quotes code (I5), MEDIA records a change (I10), PLAN asks to open a pull request (I6).
// Anything else is echoed back.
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
  SUMMARY: {
    name: "pull_request_summary",
    input: {
      summary: {
        points: [
          "Refunds now say 5 working days instead of 10, on the page and in the email.",
          "2 files, +14 −6.",
        ],
        risk: "low",
        checked: "Read both files and ran the refunds tests: 12 pass.",
      },
    },
  },
  QUOTE: { name: "read_code", input: { question: "why 5 days" } },
  MEDIA: { name: "record_walkthrough", input: { page: "/refunds" } },
  PLAN: { name: "open_pull_request", input: { branch: "eve/eng-12" } },
}

const WORD = /\b(SOURCES|QUIET|REFUND|CODE|SUMMARY|QUOTE|MEDIA|PLAN)\b/

export default defineAgent({
  model: mockModel(({ lastUserMessage, messages, toolResults }) => {
    // The word is in the person's message, or in what a channel put before it (a pull request's title, an issue's).
    const word =
      WORD.exec(lastUserMessage ?? "")?.[1] ??
      WORD.exec(
        messages
          .filter((message) => message.role === "user")
          .slice(-3)
          .map((message) => message.text)
          .join("\n")
      )?.[1]
    // A Discord catch-up: the channel's messages arrive as a block; sum them up as the instructions ask.
    const catchUp = messages
      .map((message) => message.text)
      .join("\n")
      .match(
        /<channel_messages hours="(\d+)" count="(\d+)">\n(.*)\n<\/channel_messages>/
      )
    if (catchUp) {
      const recent = JSON.parse(catchUp[3]!) as {
        author: string
        text: string
        replies: number
      }[]
      return [
        `Here is the last ${catchUp[1]} hours in this channel, ${catchUp[2]} messages in short:`,
        ...recent.map(
          (row) => `- ${row.text} (${row.author}, ${row.replies} replies)`
        ),
      ].join("\n")
    }
    if (word && toolResults.length === 0) return { toolCalls: [CALLS[word]!] }
    if (word === "SOURCES")
      return "Refunds take 5 working days [1], by the handbook [2]."
    if (word === "REFUND") return "Refund sent."
    if (word === "CODE") return "Here is the change."
    if (word === "SUMMARY") return "Summary posted."
    if (word === "QUOTE") return "Refunds take 5 working days, set here:"
    if (word === "MEDIA") return "Here is how the change looks."
    if (word === "PLAN") return "Pull request opened."
    return `echo: ${(lastUserMessage ?? "").slice(-80)}`
  }),
  defaultTools: false,
})
