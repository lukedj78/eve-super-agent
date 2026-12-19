import type { SharedSession } from "@/components/screens/chat/b4-shared-session"
import type { MessageParts } from "@/components/screens/chat/b5-message-parts"
import type { ApprovalRequest } from "@/components/screens/chat/b6-approval-card"
import type { ConnectRequest } from "@/components/screens/chat/b7-connect-prompt"
import type { QuestionSet } from "@/components/screens/chat/b8-ask-question"
import type { GeneratedCard } from "@/components/screens/chat/b9-generative-card"
import type {
  ChatConnection,
  ConnectionsExchange,
} from "@/components/screens/chat/b10-connections-menu"
import type { SetupBlocker } from "@/components/screens/chat/b11-setup-blocker"
import type { MemoryAsk } from "@/components/screens/chat/b12-save-memory"
import type { UsageLimitAsk } from "@/components/screens/chat/b2-usage-limit"
import type { ChatActivity } from "@/components/screens/chat/b2-activity"
import type { FailedTurn } from "@/components/screens/chat/b13-error-toast"
import type { SharedCopy } from "@/components/screens/chat/b14-shared-copy"
import type { ResultSet } from "@/components/screens/chat/b15-result-cards"
import type { StreamInspection } from "@/components/screens/chat/b16-stream-inspector"
import type {
  ConversationRow,
  ConversationTotals,
} from "@/components/screens/chat/b17-all-conversations"

// Sample data for the boards of area B (chat components). Names, companies and addresses are invented.

export const LOAD_ERROR = { digest: "c41e09ab" }

export const SHARED_SESSION: SharedSession = {
  title: "Supplier quotes for the studio lights",
  owner: "Noah Bianchi",
  started: "today at 09:12",
  turns: [
    {
      role: "user",
      text: "Compare the three supplier quotes for the studio lights and tell me which one to pick.",
    },
    {
      role: "assistant",
      steps: [
        "Read 3 quotes from Drive",
        "Checked delivery dates with the suppliers' terms",
      ],
      text: [
        "Quote B from Fotoluce is the cheapest at 1,240 EUR and delivers in 10 days. Quote C from Brightway costs 1,310 EUR but includes installation.",
        "Quote A from Northlight is 1,420 EUR with the longest warranty (3 years).",
      ],
    },
    { role: "user", text: "Does Quote B include the stands?" },
    {
      role: "assistant",
      text: [
        "No. Fotoluce lists the stands as an extra at 85 EUR each, so with four stands Quote B comes to 1,580 EUR, more than Quote C.",
      ],
    },
  ],
}

export const MESSAGE_PARTS: MessageParts = {
  question:
    "Can we refund order 4471 for Lumen Studio? They say the lamp arrived broken.",
  reasoning: {
    seconds: 4,
    text: "The customer reports damage on arrival. I need the order date, the refund policy for damaged goods and whether the customer sent photos, then I can say if the refund is within policy.",
  },
  tools: [
    {
      label: "Found order 4471",
      detail: "paid 3 Dec, 212 EUR",
      status: "done",
    },
    {
      label: "Read the refund policy",
      detail: "section 2, damaged goods",
      status: "done",
    },
    {
      label: "Searched the customer's emails",
      detail: "2 messages with photos",
      status: "done",
    },
    {
      label: "Could not reach the courier's tracking",
      detail: "Eve went on without it",
      status: "error",
    },
  ],
  answer: [
    "Yes. The order was paid on 3 December, 14 days ago, and the policy refunds damaged goods within 30 days when the customer sends photos, which Lumen Studio did on 16 December.",
    "I could not check the courier's delivery record, so I would ask for the box's photos too before refunding 212 EUR.",
  ],
  evidence: [
    {
      id: "e1",
      title: "Order 4471",
      detail: "Paid 3 Dec · 212 EUR · Lumen Studio",
      kind: "order",
    },
    {
      id: "e2",
      title:
        "Refund policy, section 2: damaged or faulty goods delivered within the last 30 days",
      detail: "Policies › Customers · updated 2 Nov",
      kind: "document",
    },
    {
      id: "e3",
      title: "“Lamp arrived broken” from Ada Ferri",
      detail: "Email · 16 Dec · 2 photos",
      kind: "email",
    },
  ],
}

export const APPROVAL: ApprovalRequest = {
  request: "Send the reply to Lumen Studio about the broken lamp.",
  intro:
    "Here is the reply. It needs your approval because it is sent from the workspace address.",
  title: "Send email to Ada Ferri",
  summary:
    "A reply in the thread “Lamp arrived broken”, offering a full refund of 212 EUR.",
  to: "ada.ferri@lumen.example",
  subject: "Re: Lamp arrived broken",
  from: "support@acme.example",
  preview:
    "Hi Ada, I'm sorry the lamp arrived broken. We will refund the full 212 EUR within 3 working days; there is no need to send it back. Maya",
  decidedAt: "09:42",
}

export const REJECT_REASON =
  "Offer a replacement first, and only refund if they say no."

export const CONNECT: ConnectRequest = {
  request:
    "Find a free hour with Lumen Studio next week for the product shoot.",
  app: "Google Calendar",
  reason:
    "Eve needs to read your calendar to find an hour when you are free next week.",
  can: ["See your events and when you are busy", "Suggest times in this chat"],
  cannot: ["Create, move or delete events without asking you"],
}

export const QUESTIONS: QuestionSet = {
  request: "Order the studio lights from the best supplier.",
  intro: "Before I place the order I need two answers from you.",
  questions: [
    {
      name: "quote",
      title: "Which supplier quote should I use?",
      required: true,
      choices: [
        {
          value: "a",
          label: "Northlight, 1,420 EUR",
          detail: "3-year warranty, delivery in 3 weeks",
        },
        {
          value: "b",
          label: "Fotoluce, 1,580 EUR with stands",
          detail: "Delivery in 10 days",
        },
        {
          value: "c",
          label: "Brightway, 1,310 EUR",
          detail: "Includes installation",
        },
      ],
    },
    {
      name: "note",
      title: "Anything to tell the supplier with the order?",
      description: "Eve adds it to the order email. Leave it empty to skip.",
      placeholder: "Deliver to the back entrance, Via Roma 12",
    },
  ],
  answers: [
    {
      question: "Which supplier quote should I use?",
      answer: "Brightway, 1,310 EUR",
    },
    {
      question: "Anything to tell the supplier with the order?",
      answer: "Deliver to the back entrance, Via Roma 12",
    },
  ],
  reply: [
    "Thanks. I'll prepare the order to Brightway for 1,310 EUR, with installation and your delivery note.",
  ],
}

export const GENERATED: GeneratedCard = {
  request: "How did orders go this week?",
  title: "Orders this week",
  period: "Acme Studio · 10 to 16 Dec",
  total: { label: "Orders", value: "50", delta: "+12%" },
  days: [
    { label: "Mon", value: 4 },
    { label: "Tue", value: 6 },
    { label: "Wed", value: 5 },
    { label: "Thu", value: 8 },
    { label: "Fri", value: 7 },
    { label: "Sat", value: 9 },
    { label: "Sun", value: 11 },
  ],
  max: 12,
  rows: [
    { product: "Studio lamp", sold: "21", revenue: "4,240 EUR" },
    { product: "Tripod", sold: "14", revenue: "2,960 EUR" },
    { product: "Softbox, large", sold: "9", revenue: "1,170 EUR" },
  ],
  plain: [
    "Orders rose 12% this week to 50, about 7 a day, with Sunday the busiest day (11). The studio lamp sold most: 21 units for 4,240 EUR.",
  ],
}

export const CONNECTIONS_EXCHANGE: ConnectionsExchange = {
  question: "Find the latest brand guide.",
  reply: [
    "I found two files called “Brand guide” in Drive. The newer one is from 2 December. Should I also look in your email?",
  ],
  draft: "Yes, search Gmail too",
}

export const CONNECTIONS: readonly ChatConnection[] = [
  {
    id: "drive",
    name: "Google Drive",
    detail: "Files and folders",
    icon: "folder",
    state: "on",
  },
  {
    id: "gmail",
    name: "Gmail",
    detail: "Mail you sent and received",
    icon: "mail",
    state: "on",
  },
  {
    id: "calendar",
    name: "Google Calendar",
    detail: "Events and free time",
    icon: "calendar",
    state: "on",
  },
  {
    id: "slack",
    name: "Slack",
    detail: "Channels you are in",
    icon: "message-square-text",
    state: "off",
  },
  {
    id: "github",
    name: "GitHub",
    detail: "Repositories",
    icon: "code",
    state: "not-connected",
  },
]

export const BLOCKER: SetupBlocker = {
  workspace: "Acme Studio",
  admin: "Maya Rossi",
}

export const USAGE_LIMIT: UsageLimitAsk = {
  request: "Read every support ticket from this year and sort them by topic.",
  reply: [
    "I've read 1,820 of the 4,300 tickets so far. Billing and delivery are the two largest topics.",
  ],
  usage: { input: 3_120_000, output: 41_500, costUsd: 5.18 },
}

/** B2's activity panel on the board: the long read that reached the limit, with two helpers and its steps. */
export const ACTIVITY: ChatActivity = {
  usage: USAGE_LIMIT.usage,
  subtasks: [
    { id: "t1", name: "Read tickets 1 to 2,000", kind: "agent", state: "done", seconds: 312 },
    { id: "t2", name: "Read tickets 2,001 to 4,300", kind: "agent", state: "running" },
    { id: "t3", name: "Export the topics to a sheet", kind: "tool", state: "failed", seconds: 4.2 },
  ],
  steps: [
    { id: "s1", label: "Search support tickets", state: "done", seconds: 1.4 },
    { id: "s2", label: "Read ticket batch", state: "done", seconds: 48 },
    { id: "s3", label: "Export to Google Sheets", state: "failed" },
    { id: "s4", label: "Group tickets by topic", state: "running" },
  ],
}

export const MEMORY: MemoryAsk = {
  request:
    "Draft the weekly update for the team. Keep it short, I hate long emails, and sign it Maya.",
  reply: [
    "Here is a five-line update with this week's launches and the two open risks, signed Maya.",
  ],
  memory: "Maya prefers short emails, signed with her first name.",
}

export const FAILED_TURN: FailedTurn = {
  request: "Draft a reply to the customer about the broken lamp.",
  partial: ["Hi Ada, I'm sorry the lamp arrived"],
}

export const SHARED_COPY: SharedCopy = {
  title:
    "Q3 launch plan: dates, risks and the open decisions for the autumn collection",
  sharedBy: "Maya Rossi",
  sharedOn: "15 Dec",
  turns: [
    {
      role: "user",
      text: "Summarise the Q3 launch plan and the open risks.",
      files: [
        {
          name: "launch-plan-v3.pdf",
          type: "application/pdf",
          size: 1_240_000,
        },
      ],
    },
    {
      role: "assistant",
      text: [
        "The launch is set for 14 October. Three risks are still open: the lead time of the printed catalogue, the review of the product copy, and the sign-off on the new prices.",
        "The catalogue is the tightest: the printer needs files by 9 September, a week before the copy review ends.",
      ],
      sources: [
        { title: "launch-plan-v3.pdf", detail: "p. 4" },
        { title: "Risk register", detail: "updated 12 Dec" },
      ],
    },
    { role: "user", text: "Who owns the pricing sign-off?" },
    {
      role: "assistant",
      text: [
        "Noah Bianchi, with a deadline of 20 September in the risk register.",
      ],
    },
  ],
}

export const RESULTS: ResultSet = {
  taskList: {
    request: "What's still open for the launch?",
    reply:
      "Five tasks are tied to the launch; four are still open and one is overdue.",
    tasks: [
      {
        id: "r1",
        title: "Send the printer the final catalogue files",
        due: "Dec 18",
        status: "open",
      },
      {
        id: "r2",
        title:
          "Review the product copy for the autumn collection, all twelve pages",
        due: "Dec 19",
        status: "open",
      },
      {
        id: "r3",
        title: "Book the photographer",
        due: "Dec 15",
        status: "overdue",
      },
      {
        id: "r4",
        title: "Sign off the new prices",
        due: "Dec 20",
        status: "open",
      },
      {
        id: "r5",
        title: "Reconcile November invoices",
        due: "Dec 12",
        status: "done",
      },
    ],
  },
  task: {
    request: "Reconcile the November invoices.",
    reply:
      "I started it. It runs in the background; I'll tell you here when it's done.",
    title: "Reconcile November invoices",
    step: "Step 3 of 5: matching payments",
    progress: 60,
    details: [
      { label: "Started", value: "Today, 09:12" },
      { label: "Invoices", value: "48 of 80 matched" },
      { label: "Due", value: "Dec 20" },
    ],
  },
  statistics: {
    request: "How did support do this week?",
    reply: "Busier than last week, and faster.",
    period: "10 to 16 Dec, against the week before",
    figures: [
      {
        label: "Conversations",
        value: "128",
        delta: "+18%",
        trend: "up",
        tone: "neutral",
        note: "Across all channels",
      },
      {
        label: "First reply",
        value: "4 min",
        delta: "−2 min",
        trend: "down",
        tone: "positive",
        note: "Median",
      },
      {
        label: "Refunds",
        value: "3",
        delta: "+1",
        trend: "up",
        tone: "negative",
        note: "212 EUR in total",
      },
    ],
  },
  analysis: {
    request: "Read Ada's email and tell me what she wants.",
    reply: "She is polite and wants her money back, within the 30-day window.",
    source: "“Lamp arrived broken” · Ada Ferri · 16 Dec",
    sentiment: "Polite",
    intent: "Refund request",
    confidence: 0.92,
    phrases: ["arrived broken", "photos attached", "money back"],
    summary:
      "The customer reports the lamp arrived broken, attaches two photos and asks for a refund rather than a replacement.",
  },
}

export const INSPECTION: StreamInspection = {
  request: "Check order 4471.",
  reply: [
    "The order was paid 14 days ago, on 3 December, for 212 EUR.",
    "It shipped on 5 December with the standard courier.",
  ],
  steps: ["Found order 4471", "Read the shipping record"],
  runId: "run_91f3",
  model: "example-large",
  latency: "3.0 s",
  tokens: "1,204",
  cost: "0.004 EUR",
  events: [
    { at: "00:00.00", kind: "start", detail: "run_91f3 · example-large" },
    { at: "00:00.41", kind: "tool", detail: 'search_orders {"id":4471}' },
    { at: "00:01.20", kind: "result", detail: "search_orders ok · 212 ms" },
    { at: "00:01.38", kind: "tool", detail: 'read_shipping {"order":4471}' },
    { at: "00:02.05", kind: "result", detail: "read_shipping ok · 180 ms" },
    {
      at: "00:02.21",
      kind: "text",
      detail: '"The order was paid 14 days ago…"',
    },
    { at: "00:03.02", kind: "finish", detail: "stop · 1,204 tokens" },
  ],
}

export const INSPECTION_FAILED: StreamInspection = {
  ...INSPECTION,
  steps: ["Found order 4471", "Could not read the shipping record"],
  latency: "11.4 s",
  tokens: "412",
  cost: "0.001 EUR",
  events: [
    ...INSPECTION.events.slice(0, 4),
    {
      at: "00:11.38",
      kind: "error",
      detail: "read_shipping timed out after 10 s",
      failed: true,
    },
  ],
}

export const CONVERSATIONS: readonly ConversationRow[] = [
  {
    id: "c1",
    title:
      "Q3 launch plan: dates, risks and the open decisions for the autumn collection",
    channel: "web",
    person: "Maya Rossi",
    messages: 42,
    tokens: "18.2k",
    cost: "0.06 EUR",
    last: "Today, 10:04",
  },
  {
    id: "c2",
    title: "Customer email draft for Lumen Studio",
    channel: "slack",
    person: "Maya Rossi",
    messages: 12,
    tokens: "4.1k",
    cost: "0.01 EUR",
    last: "Today, 09:42",
  },
  {
    id: "c3",
    title: "Refund call recap",
    channel: "voice",
    person: "Noah Bianchi",
    messages: 27,
    tokens: "9.6k",
    cost: "0.03 EUR",
    last: "Yesterday",
  },
  {
    id: "c4",
    title: "Supplier quotes for the studio lights",
    channel: "web",
    person: "Noah Bianchi",
    messages: 9,
    tokens: "6.3k",
    cost: "0.02 EUR",
    last: "Yesterday",
  },
  {
    id: "c5",
    title: "Delivery address change",
    channel: "phone",
    person: "Giulia Conti",
    messages: 6,
    tokens: "1.8k",
    cost: "0.01 EUR",
    last: "Mon",
  },
  {
    id: "c6",
    title: "Weekly digest for the sales channel",
    channel: "email",
    person: "Maya Rossi",
    messages: 4,
    tokens: "3.2k",
    cost: "0.01 EUR",
    last: "Mon",
  },
  {
    id: "c7",
    title: "Metrics definitions",
    channel: "slack",
    person: "Elena Neri",
    messages: 18,
    tokens: "7.4k",
    cost: "0.02 EUR",
    last: "Dec 12",
  },
]

export const CONVERSATION_TOTALS: ConversationTotals = {
  conversations: "128",
  messages: "2,341",
  tokens: "1.2M",
  cost: "4.10 EUR",
}
