import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The agent of the browser tests (apps/web/e2e): the real channel and auth (agent/), with a mock model that answers with the last
// message and some markdown, so a test can read its own words back and nothing is spent. A message that starts with a word
// below makes the model call one tool first, so the tests see what the chat draws for it: ASK a question (B8), SEND an
// update that waits for approval (B6), REMEMBER a fact (B12, with "Ask before saving" on), CHECK a call that fails (B5),
// SHOW chart|tasks|task|stats|analysis|broken a card drawn in the reply (B9, B15), RUNS record three browser runs (E13),
// WATCHES check the person's watches once (E10), ORDER look up a customer's order (I9), FILES edit|hold|release work on the drive (E3),
// FACTORY record the software factory's repos, pull requests, threads and two runs (E15, E16, E5),
// WORK record a coding task, an investigation and a reviewed draft (E4, E6, E8), QUERY, PUBLISH and BUY work
// that waits for an approval on its own card (E7, E9, E11), CITE the documents a reply rests on (B5), OFFER an app to
// connect (B7). Eve's own browser, on the local Chromium (EVE_BROWSER=local): BROWSE <url> opens a task there once
// approved (D1), SHOT takes a screenshot, HANDOFF hands a step to the person (D2); SIGNIN shows a sign-in waiting for
// the person's approval (G7). SPEND answers as if it had read 4M new tokens, so the next model call pauses on the
// usage limit (B2).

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
      {
        id: "t1",
        title: "Send the Q3 report to the board",
        due: "Today",
        status: "overdue",
      },
      {
        id: "t2",
        title: "Review the pricing page copy",
        due: "Tomorrow",
        status: "open",
      },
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
      {
        label: "Orders",
        value: "312",
        delta: "+8%",
        trend: "up",
        tone: "positive",
        note: "vs November",
      },
      {
        label: "Refunds",
        value: "9",
        delta: "-3",
        trend: "down",
        tone: "positive",
        note: "vs November",
      },
      {
        label: "Basket",
        value: "58 EUR",
        delta: "-2%",
        trend: "down",
        tone: "negative",
        note: "vs November",
      },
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

const calls: Record<
  string,
  (rest: string) => { name: string; input: unknown }
> = {
  ASK: (rest) => ({
    name: "ask_question",
    input: {
      question: rest || "When should the launch go out?",
      options: [
        {
          label: "This week",
          description: "Ship on Friday with what is ready.",
        },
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
    input: {
      text: rest || "Prefers updates on Monday mornings",
      category: "preferences",
    },
  }),
  CHECK: (rest) => ({
    name: "check_stock",
    input: { item: rest || "linen sets" },
  }),
  // A customer of the business asks about an order (I9): before Eve reads it, the customer confirms their email (T27).
  ORDER: (rest) => ({
    name: "customer_order",
    input: { order: rest || "4471" },
  }),
  SHOW: (rest) => ({
    name: "render_ui",
    input: { card: CARDS[rest] ?? CARDS.broken },
  }),
  RUNS: () => ({ name: "record_runs", input: {} }),
  WATCHES: () => ({ name: "check_watches", input: {} }),
  FILES: (rest) => ({ name: "change_files", input: { what: rest || "edit" } }),
  FACTORY: () => ({ name: "record_factory", input: {} }),
  WORK: () => ({ name: "record_work", input: {} }),
  PROVIDERS: (rest) => ({ name: "set_providers", input: { provider: rest || "none" } }),
  QUERY: () => ({ name: "do_work", input: WORK.QUERY! }),
  PUBLISH: () => ({ name: "do_work", input: WORK.PUBLISH! }),
  BUY: () => ({ name: "do_work", input: WORK.BUY! }),
  CITE: (rest) => ({ name: "cite_sources", input: { question: rest || "How do refunds work?" } }),
  BROWSE: (rest) => ({ name: "browser_open", input: { task: "Check the plans on the pricing page", url: rest } }),
  SHOT: () => ({ name: "browser_act", input: { action: "screenshot" } }),
  SIGNIN: () => ({ name: "ask_sign_in", input: { site: "portal.supplier.example" } }),
  HANDOFF: () => ({
    name: "browser_handoff",
    input: {
      need: "Sign in to the supplier's portal with your own account.",
      steps: ["Take over the screen", "Sign in", "Hand back to Eve"],
    },
  }),
  OFFER: (rest) => ({
    name: "offer_connection",
    input: { service: rest || "notion", reason: "Your meeting notes are in Notion." },
  }),
}

// What QUERY, PUBLISH and BUY ask about (E7, E9, E11): the card's fields, and what the work returns once approved.
const ANALYST = {
  askedBy: "Maya Rossi",
  description: "It reads every signup of the last six weeks.",
  sql: "SELECT week, count(*) AS signups\nFROM signups\nWHERE created_at >= now() - interval '6 weeks'\nGROUP BY week ORDER BY week",
  cost: { estimate: "$4.20", rows: "1.2 billion rows", time: "about 40 s" },
}
const PUBLICATION_ITEMS = [
  {
    title: "Introducing Acme Studio 2.0",
    kind: "entry",
    icon: "file-text",
    detail: "Blog post · version 3",
    change: "new",
  },
  {
    title: "December newsletter",
    kind: "entry",
    icon: "mail",
    detail: "Newsletter · 2 sections",
    change: "changed",
  },
  {
    title: "studio-hero.png",
    kind: "asset",
    icon: "image",
    detail: "Image · 1600 × 900",
    change: "new",
  },
]
const PURCHASE = {
  item: "Ergonomic chair, graphite",
  seller: "officegoods.example",
  total: "€412.00",
  card: "Visa ending 4242",
  lines: [
    { label: "Chair", value: "€389.00" },
    { label: "Delivery", value: "€23.00" },
  ],
  checks: ["Under your €500 limit", "Seller used before"],
}
const WORK: Record<string, Record<string, unknown>> = {
  QUERY: {
    ui: "query-cost",
    ...ANALYST,
    outcome: {
      ui: "analyst-answer",
      ...ANALYST,
      cost: { ...ANALYST.cost, charged: "$3.90" },
      chart: {
        title: "Signups per week",
        description: "Last six weeks",
        bars: [
          { label: "W45", value: 160, display: "160" },
          { label: "W46", value: 171, display: "171" },
          { label: "W47", value: 173, display: "173" },
          { label: "W48", value: 142, display: "142" },
        ],
      },
      table: {
        head: ["Week", "Signups"],
        rows: [
          ["W45", "160"],
          ["W46", "171"],
          ["W47", "173"],
          ["W48", "142"],
        ],
      },
    },
  },
  PUBLISH: {
    ui: "publication",
    destination: "the Acme website",
    items: PUBLICATION_ITEMS,
    outcome: {
      ui: "publication-result",
      items: PUBLICATION_ITEMS.map((item, index) => ({
        ...item,
        result: index === 1 ? "failed" : "published",
      })),
      decided: { by: "Maya Rossi", at: "10:42" },
      failure:
        "The newsletter did not publish: its list was locked. The other items are live.",
    },
  },
  BUY: {
    ui: "purchase",
    ...PURCHASE,
    outcome: {
      ui: "purchase-result",
      decided: { by: "Maya Rossi", at: "10:44", order: "OG-55821" },
    },
  },
}

export default defineAgent({
  model: mockModel(({ userMessages, messages, toolResults }) => {
    const last = userMessages.at(-1) ?? ""
    // After a tool ran (or was refused or answered), the reply says so and the turn ends.
    if (messages.at(-1)?.role === "tool") {
      const result = toolResults.at(-1)
      if (result?.name === "render_ui" || result?.name === "do_work")
        return "Here it is."
      if (result?.name === "customer_order")
        return JSON.stringify(result.output ?? {}).includes('"verify":true')
          ? "To show your order I need you to confirm your email: the chat now shows a box to get a code."
          : "I can't find an order with that number for your email. Could you check it?"
      if (result?.name === "browser_open") return "I opened the page and I'm working on it."
      if (result?.name === "browser_act") return "Here is the screen as it is now."
      if (result?.name === "ask_sign_in") return "Approve the sign-in and I'll carry on."
      if (result?.name === "cite_sources")
        return "Refunds are open for 30 days from delivery [1]. Store credit never expires [2]."
      return `Done: ${JSON.stringify(result?.output ?? null)}`
    }
    const [word, ...rest] = last.trim().split(" ")
    if (word === "SPEND")
      return {
        text: "That took a lot of reading.",
        usage: { inputTokens: 4_000_000, outputTokens: 200 },
      }
    const call = calls[word ?? ""]
    if (call) return { toolCalls: [call(rest.join(" "))] }
    return `You asked: ${last}\n\n- **First** point\n- Second point\n\n\`\`\`ts\nconst answer = 42\n\`\`\``
  }),
  defaultTools: false,
  // The product's rule (agent/lib/usage-limit.ts) on new input; the fixture replaces agent.ts, so it is written out here.
  limits: {
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 3_000_000,
  },
})
