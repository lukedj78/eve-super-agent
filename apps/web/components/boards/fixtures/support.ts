import type {
  SupportCase,
  SupportConversation,
} from "@/components/screens/support/k1-support-console"
import type { CustomerRecord } from "@/components/screens/support/k2-customer-record"
import type {
  HelpFolder,
  SupportChannel,
  SupportPolicy,
  TicketSystem,
} from "@/components/screens/support/k3-support-settings"

// Sample data for the boards of area K (customer support). Names, shops and addresses are invented.

export const CASES: readonly SupportCase[] = [
  {
    id: "c1",
    customer: "Sofia Marino",
    email: "sofia.marino@example.com",
    topic: "Change the delivery address of order 4471",
    waiting: "18 min",
    channel: "Web chat",
    order: "4471",
    status: "escalated",
  },
  {
    id: "c2",
    customer: "Tomás Okafor",
    email: "tomas@example.net",
    topic:
      "Refund above the limit for a damaged lamp shipped in two boxes, one of them crushed",
    waiting: "12 min",
    channel: "Email",
    order: "4390",
    status: "escalated",
  },
  {
    id: "c3",
    customer: "Lena Varga",
    email: "lena.varga@example.org",
    topic: "Wants to speak to a person",
    waiting: "9 min",
    channel: "Web chat",
    status: "escalated",
  },
  {
    id: "c4",
    customer: "Arjun Patel",
    email: "arjun@example.com",
    topic: "Warranty question on a blender",
    waiting: "25 min",
    channel: "Email",
    order: "4122",
    status: "specialist",
  },
  {
    id: "c5",
    customer: "Mei Lindqvist",
    email: "mei@example.net",
    topic: "Login code not arriving",
    waiting: "4 min",
    channel: "SMS",
    status: "eve",
  },
  {
    id: "c6",
    customer: "Oskar Brandt",
    email: "oskar.b@example.org",
    topic: "Invoice with the wrong company name",
    waiting: "2 min",
    channel: "Web chat",
    order: "4468",
    status: "eve",
  },
]

export const CONVERSATION: SupportConversation = {
  caseId: "c1",
  escalation:
    "Order 4471 has shipped, and the policy does not allow an address change after shipping. Sofia asked twice for a person.",
  messages: [
    {
      id: "m1",
      from: "customer",
      name: "Sofia Marino",
      time: "09:30",
      text: "Hi, I moved last week. Can you send order 4471 to Via Lunga 12 instead?",
    },
    {
      id: "m2",
      from: "eve",
      name: "Eve",
      time: "09:30",
      text: "Order 4471 left the warehouse yesterday, so I can't change its address. I can send it to a pickup point near your new home instead.",
    },
    {
      id: "m3",
      from: "customer",
      name: "Sofia Marino",
      time: "09:32",
      text: "A pickup point doesn't work for me, I'm away all week. Can I talk to someone?",
    },
    {
      id: "m4",
      from: "eve",
      name: "Eve",
      time: "09:32",
      text: "Of course. I've passed this to the support team; someone will reply here shortly.",
    },
  ],
}

export const CUSTOMER: CustomerRecord = {
  name: "Sofia Marino",
  email: "sofia.marino@example.com",
  since: "March 2023",
  figures: { orders: "6", spent: "€412.50", open: "1" },
  selected: "4471",
  orders: [
    {
      number: "4471",
      date: "14 Dec",
      items: "Linen bedding set, 2 pillow cases",
      total: "€129.00",
      status: "shipped",
      cancel: "not-allowed",
      ret: "allowed",
    },
    {
      number: "4402",
      date: "28 Nov",
      items: "Ceramic table lamp",
      total: "€84.00",
      status: "delivered",
      cancel: "not-allowed",
      ret: "allowed",
    },
    {
      number: "4317",
      date: "2 Nov",
      items: "Wool throw, charcoal",
      total: "€59.50",
      status: "delivered",
      cancel: "not-allowed",
      ret: "approval",
    },
    {
      number: "4188",
      date: "30 Sep",
      items: "Set of 4 glasses",
      total: "€32.00",
      status: "returned",
      cancel: "not-allowed",
      ret: "not-allowed",
    },
    {
      number: "3904",
      date: "18 Jun",
      items: "Oak serving board",
      total: "€46.00",
      status: "delivered",
      cancel: "not-allowed",
      ret: "not-allowed",
    },
    {
      number: "4475",
      date: "16 Dec",
      items: "Gift card",
      total: "€62.00",
      status: "processing",
      cancel: "allowed",
      ret: "not-allowed",
    },
  ],
  checks: [
    {
      id: "p1",
      action: "Cancel the order",
      verdict: "not-allowed",
      reason:
        "It shipped on 15 December. Only orders still in the warehouse can be cancelled.",
    },
    {
      id: "p2",
      action: "Change the delivery address",
      verdict: "not-allowed",
      reason:
        "Shipped orders keep their address. Eve can offer a pickup point instead.",
    },
    {
      id: "p3",
      action: "Start a return",
      verdict: "allowed",
      reason:
        "Returns open within 30 days of delivery; it has not been delivered yet.",
    },
    {
      id: "p4",
      action: "Refund up to €100",
      verdict: "allowed",
      reason:
        "Below the limit Eve may refund alone, once the return is received.",
    },
    {
      id: "p5",
      action: "Refund the full €129.00",
      verdict: "approval",
      reason: "Above €100 the support team decides.",
    },
  ],
}

export const POLICY: SupportPolicy = {
  refundDays: "30",
  refundLimit: "100.00",
  currency: "€",
  cancelBeforeShipping: true,
  returns: true,
  addressAfterShipping: false,
  overLimit: "escalate",
  helpFolder: "help-centre",
}

export const HELP_FOLDERS: readonly HelpFolder[] = [
  { id: "help-centre", name: "Help centre" },
  { id: "policies", name: "Shop policies" },
]

export const CHANNELS: readonly SupportChannel[] = [
  { id: "web", name: "Web chat", detail: "On your shop's pages", on: true },
  { id: "email", name: "Email", detail: "help@lindenhome.example", on: true },
  { id: "sms", name: "Text messages", detail: "+39 02 0000 0000", on: false },
  {
    id: "updates",
    name: "Order updates",
    detail: "Eve writes first when an order ships or is late",
    on: true,
  },
]

export const TICKETS: TicketSystem = {
  system: "webhook",
  test: "ok",
  testedAt: "09:12",
}

export const SUPPORT_ERROR = {
  message:
    "The ticket system is not answering right now. Try again in a moment; Eve keeps handling new conversations.",
  digest: "k1b3e9d0",
}

export const LOAD_ERROR = { digest: "k7c20f45" }
