import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The agent of the browser tests (apps/web/e2e): the real channel and auth (agent/), with a mock model that answers with the last
// message and some markdown, so a test can read its own words back and nothing is spent. A message that starts with a word
// below makes the model call one tool first, so the tests see what the chat draws for it: ASK a question (B8), SEND an
// update that waits for approval (B6), REMEMBER a fact (B12, with "Ask before saving" on), CHECK a call that fails (B5),
// SHOW chart|tasks|task|stats|analysis|broken a card drawn in the reply (B9, B15), RUNS record three browser runs (E13),
// WATCHES check the person's watches once (E10), FILES edit|hold|release work on the drive (E3),
// FACTORY record the software factory's repos, pull requests, threads and two runs (E15, E16, E5).

// What SHOW draws (B9, B15): each card in the shape the chat reads; "broken" is a card the chat cannot draw.
const CARDS: Record<string, Record<string, unknown>> = {
  chart: {
    ui: "chart",
    title: "Sales this week",
    period: "8 to 14 December",
    total: { label: "Revenue", value: "4,820 EUR", delta: "+12%" },
    days: [
      { label: "Mon", value: 520 },
      { label: "Tue", value: 610 },
      { label: "Wed", value: 580 },
      { label: "Thu", value: 760 },
      { label: "Fri", value: 840 },
      { label: "Sat", value: 910 },
      { label: "Sun", value: 600 },
    ],
    rows: [
      { product: "Linen shirt", sold: "42", revenue: "1,680 EUR" },
      { product: "Canvas tote", sold: "35", revenue: "875 EUR" },
      { product: "Wool scarf", sold: "18", revenue: "720 EUR" },
    ],
  },
  tasks: {
    ui: "task-list",
    title: "This week's tasks",
    tasks: [
      { id: "t1", title: "Send the Q3 report to the board", due: "Today", status: "overdue" },
      { id: "t2", title: "Review the pricing page copy", due: "Tomorrow", status: "open" },
      { id: "t3", title: "Book the photographer", due: "Fri", status: "open" },
      { id: "t4", title: "Order the new labels", due: "Mon", status: "done" },
    ],
  },
  task: {
    ui: "task",
    title: "Weekly sales digest",
    step: "Reading this week's orders",
    progress: 40,
    details: [
      { label: "Started", value: "10:02" },
      { label: "Sources", value: "Orders, Stripe" },
    ],
  },
  stats: {
    ui: "statistics",
    title: "Shop this month",
    period: "December, to date",
    figures: [
      { label: "Orders", value: "312", delta: "+8%", trend: "up", tone: "positive", note: "vs November" },
      { label: "Refunds", value: "9", delta: "-3", trend: "down", tone: "positive", note: "vs November" },
      { label: "Basket", value: "58 EUR", delta: "-2%", trend: "down", tone: "negative", note: "vs November" },
    ],
  },
  analysis: {
    ui: "text-analysis",
    title: "Customer email",
    source: "Email from a customer, 16 Dec",
    sentiment: "Positive",
    intent: "Exchange",
    confidence: 0.86,
    phrases: ["love the fabric", "too long", "swap for an S"],
    summary: "The customer likes the shirt and wants a smaller size.",
  },
  broken: { ui: "chart", title: "Sales this week" },
}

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
  SHOW: (rest) => ({ name: "render_ui", input: { card: CARDS[rest] ?? CARDS.broken } }),
  RUNS: () => ({ name: "record_runs", input: {} }),
  WATCHES: () => ({ name: "check_watches", input: {} }),
  FILES: (rest) => ({ name: "change_files", input: { what: rest || "edit" } }),
  FACTORY: () => ({ name: "record_factory", input: {} }),
}

export default defineAgent({
  model: mockModel(({ userMessages, messages, toolResults }) => {
    const last = userMessages.at(-1) ?? ""
    // After a tool ran (or was refused or answered), the reply says so and the turn ends.
    if (messages.at(-1)?.role === "tool") {
      const result = toolResults.at(-1)
      if (result?.name === "render_ui")
        return "Here it is."
      return `Done: ${JSON.stringify(result?.output ?? null)}`
    }
    const [word, ...rest] = last.trim().split(" ")
    const call = calls[word ?? ""]
    if (call) return { toolCalls: [call(rest.join(" "))] }
    return `You asked: ${last}\n\n- **First** point\n- Second point\n\n\`\`\`ts\nconst answer = 42\n\`\`\``
  }),
  defaultTools: false,
})
