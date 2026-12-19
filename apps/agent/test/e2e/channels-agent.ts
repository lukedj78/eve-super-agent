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
    // A customer of the business (I9): ORDERQ looks the order up and says where it is; ADDRESS looks it up and, when the
    // rules don't allow a new address, hands the conversation to a specialist.
    // Once the customer proves their email (T27), the chat tells Eve: she looks up the order they asked about before.
    const confirmed = /confirmed their email with the code/.test(
      lastUserMessage ?? ""
    )
    const customer = confirmed
      ? "ORDERQ"
      : /\b(ORDERQ|ADDRESS|POLICY|AGAIN)\b/.exec(lastUserMessage ?? "")?.[1]
    if (customer) {
      // A customer's conversation is one session over many turns: only this turn's tool results count.
      const lastUser = messages
        .map((message) => message.role)
        .lastIndexOf("user")
      const turnTools = messages
        .slice(lastUser + 1)
        .filter((message) => message.role === "tool").length
      const results = turnTools ? toolResults.slice(-turnTools) : []
      // C-14: POLICY asks the help articles, answers from them with the article named, or hands over.
      if (customer === "POLICY") {
        const question = (lastUserMessage ?? "").replace("POLICY", "").trim()
        if (results.length === 0)
          return { toolCalls: [{ name: "search_help", input: { question } }] }
        // What Eve is given: the passages, each under its article's number and title.
        const article = /\[1\] (.+)\n(.+)/.exec(String(results[0]?.output))
        if (article) return `${article[2]} [1] ${article[1]}`
        if (results.length === 1)
          return {
            toolCalls: [
              {
                name: "hand_to_specialist",
                input: { reason: "A question the help articles don't answer." },
              },
            ],
          }
        return "I don't have an answer for that, so I've asked a specialist to help."
      }
      // C-11: AGAIN says what Eve was told of the customer's earlier conversations, if anything.
      if (customer === "AGAIN") {
        const history = messages
          .map((message) => message.text ?? "")
          .find((text) => text.includes("<customer-history"))
        const first = /\d{4}-\d{2}-\d{2} · .+/.exec(history ?? "")?.[0]
        return first ? `Welcome back. Last time: ${first}` : "First time here."
      }
      const asked = confirmed
        ? messages
            .filter((message) => message.role === "user")
            .map((message) => message.text)
            .reverse()
            // What Eve is told of earlier conversations quotes them: not what the customer asks now.
            .filter((text) => !text?.includes("<customer-history"))
            .find((text) => /\bORDERQ\b/.test(text ?? ""))
        : lastUserMessage
      const order = /\b(\d{4})\b/.exec(asked ?? "")?.[1] ?? "0000"
      if (results.length === 0)
        return { toolCalls: [{ name: "customer_order", input: { order } }] }
      const found = JSON.stringify(results[0]?.output ?? {})
      if (found.includes('"verify":true'))
        return "To show your order I need you to confirm your email: the chat now shows a box to get a code."
      if (!found.includes('"found":true'))
        return "I can't find an order with that number for your email. Could you check it?"
      if (customer === "ORDERQ")
        return `Your order ${order} is ${/"status":"(\w+)"/.exec(found)?.[1] ?? "on file"}.`
      const blocked = /"action":"address","verdict":"not-allowed"/.test(found)
      if (blocked && results.length === 1)
        return {
          toolCalls: [
            {
              name: "hand_to_specialist",
              input: { reason: "Wants a new address after shipping." },
            },
          ],
        }
      return blocked
        ? "Your order has already shipped, so I can't change the address from here. I've asked a specialist to look at the options with you."
        : "I can change the address while it's still with us."
    }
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
