import type { Speaker } from "@/components/screens/channels/channel-parts"
import type { SlackThreadEntry } from "@/components/screens/channels/i1-slack-thread"
import type { SlackApproval } from "@/components/screens/channels/i2-slack-approval"
import type { EmailDigest } from "@/components/screens/channels/i3-email-digest"
import type { TextEntry } from "@/components/screens/channels/i4-text-approval"
import type { GithubPrThread } from "@/components/screens/channels/i5-github-pr"
import type { LinearSession } from "@/components/screens/channels/i6-linear-session"
import type { DiscordCatchUp } from "@/components/screens/channels/i7-discord-catchup"
import type { CodeChannel } from "@/components/screens/channels/i8-slack-code"
import type {
  CustomerChannel,
  CustomerEmailCheck,
} from "@/components/screens/channels/i9-customer-channel"
import type { PrMedia } from "@/components/screens/channels/i10-pr-media"

// Sample data for the boards of area I (channel surfaces): the threads Eve takes part in, in other products. Names,
// companies, handles and addresses are invented; domains are `example`.

const EVE: Speaker = { name: "Eve", kind: "eve" }
const EVE_GITHUB: Speaker = { name: "eve-agent", kind: "eve" }
const MAYA: Speaker = { name: "Maya Rossi", initials: "MR" }
const NOAH: Speaker = { name: "Noah Bianchi", initials: "NB" }
const PRIYA: Speaker = { name: "Priya Nair", initials: "PN" }
const SOFIA: Speaker = { name: "Sofia Marin", initials: "SM" }

export const I1_PLACE = "#acme-ops · thread"
export const I1_THREAD: readonly SlackThreadEntry[] = [
  {
    kind: "message",
    id: "m1",
    from: NOAH,
    time: "10:02",
    text: [
      "@Eve what did we agree with Northfield Supply about the renewal date?",
    ],
  },
  {
    kind: "message",
    id: "m2",
    from: EVE,
    time: "10:02",
    text: [
      "The renewal moves to 1 March, with a 30-day notice period.",
      1,
      " Prices stay as in the current contract until then, and the volume discount applies from the second quarter.",
      2,
    ],
    sources: [
      {
        n: 1,
        title: "Northfield Supply call notes, 28 Nov",
        where: "Docs · Sales / Accounts",
      },
      {
        n: 2,
        title:
          "Northfield Supply master agreement v3, clause 7 (pricing and volume discounts)",
        where: "Drive · Contracts",
      },
    ],
  },
  {
    kind: "message",
    id: "m3",
    from: PRIYA,
    time: "10:20",
    text: [
      "Thanks, I'll update the account record. Noah, did their November invoice come in yet?",
    ],
  },
  { kind: "quiet", id: "q1" },
  {
    kind: "message",
    id: "m4",
    from: MAYA,
    time: "10:24",
    text: ["@Eve remind me here on 1 February to send them the notice."],
  },
  {
    kind: "message",
    id: "m5",
    from: EVE,
    time: "10:24",
    text: [
      "Done. I'll post the reminder in this thread on 1 February at 09:00 and tag you.",
    ],
  },
]

export const I2_PLACE = "#support-escalations"
export const I2_APPROVAL: SlackApproval = {
  request: {
    from: SOFIA,
    time: "11:10",
    text: "@Eve the customer on order 4471 says the mug arrived broken and sent a photo. Can we refund it?",
  },
  eve: EVE,
  time: "11:14",
  intro:
    "I checked the order and the photo. The order qualifies for a refund, so I drafted one.",
  title: "Refund order 4471",
  details: [
    { label: "Customer", value: "Lena Park · lena.park@customer.example" },
    { label: "Reason", value: "Arrived damaged, photo attached" },
    { label: "Policy", value: "Refund within 30 days of delivery" },
    { label: "Amount", value: "$84.00 to the original card" },
  ],
  approvers: "Maya Rossi, Noah Bianchi",
  decidedBy: "Maya Rossi",
  decidedAt: "11:16",
  result: {
    time: "11:16",
    text: "Refund sent. Lena will see $84.00 on her card in 3 to 5 working days, and I emailed her the receipt.",
  },
}

export const I3_DIGEST: EmailDigest = {
  workspace: "Acme Studio",
  eve: { name: "Eve · eve@acme.example", kind: "eve" },
  person: MAYA,
  sentLine: "Mon 08:00 · to maya@acme.example",
  figures: { done: 14, answered: 38, waiting: 3 },
  waiting: [
    {
      title: "Approve the vendor invoice",
      detail: "$1,240 from Northfield Supply, due Friday",
    },
    {
      title: "Reply to Priya Nair",
      detail: "Question about the renewal terms",
    },
    {
      title: "Review pull request #482",
      detail: "Fix rounding in invoice totals",
    },
  ],
  reply: {
    sentLine: "Mon 08:41",
    text: "approve 1",
    quote:
      "1. Approve the vendor invoice · $1,240 from Northfield Supply, due Friday",
  },
  answer: {
    sentLine: "Mon 08:42",
    text: "Done. The Northfield Supply invoice of $1,240 is approved and scheduled for payment on Thursday. Items 2 and 3 are still waiting on you.",
  },
}

export const I4_PLACE = "Eve · +1 555 0142"
export const I4_THREAD: readonly TextEntry[] = [
  { kind: "day", id: "d1", label: "Today 14:02" },
  {
    kind: "me",
    id: "t1",
    texts: ["Move my 3pm with Noah to Thursday"],
    footer: "read",
  },
  {
    kind: "eve",
    id: "t2",
    texts: [
      "Thursday at 3pm works for both of you.",
      "This sends Noah a new invite and cancels today's meeting. Approve it here:",
    ],
  },
  {
    kind: "link",
    id: "t3",
    title: "Move the meeting with Noah",
    url: "eve.example/a/7Kq2m",
  },
  { kind: "approved", id: "a1", time: "14:05" },
  {
    kind: "eve",
    id: "t5",
    texts: [
      "Done. Noah has the invite for Thursday at 3pm and today's slot is free again.",
    ],
  },
]

export const I5_PLACE = "acme/web · pull request #482"
export const I5_THREAD: GithubPrThread = {
  pr: {
    number: 482,
    title: "Fix rounding in invoice totals",
    author: "noah-b",
    commits: 3,
    base: "main",
    branch: "fix/invoice-rounding",
  },
  eve: EVE_GITHUB,
  summary: {
    time: "2 hours ago",
    points: [
      "Rounds each line item before tax instead of rounding the total after tax.",
      "3 files changed, 2 tests added for invoices with mixed tax rates.",
      "No change to stored invoices: only new invoices use the new rounding.",
    ],
    risk: "low",
    checked: "Totals match on 40 sample invoices",
  },
  question: {
    from: { name: "noah-b", initials: "NB" },
    time: "1 hour ago",
    text: "@eve-agent does this affect refunds?",
  },
  answer: {
    time: "1 hour ago",
    text: "No. Refunds read the total stored on the invoice, which this change does not touch:",
    file: "billing/refund.ts",
    startLine: 39,
    lines: [
      "export function refundAmount(invoice: Invoice) {",
      "  // The stored total, rounded when the invoice was issued",
      "  return invoice.storedTotal",
      "}",
    ],
    highlight: 41,
  },
  outside: {
    from: { name: "drive-by-dev", initials: "DD" },
    time: "20 minutes ago",
    text: "@eve-agent can you merge this now?",
  },
}

export const I6_SESSION: LinearSession = {
  issue: {
    key: "ACM-218",
    title: "Checkout button misaligned on phone",
    state: "In progress",
  },
  ask: {
    from: MAYA,
    time: "09:12",
    text: "@Eve can you take this one? It shows on every phone narrower than 400px.",
  },
  eve: EVE,
  plan: {
    time: "09:13",
    text: "On it. I'll fix the spacing, add a visual test at phone size and open a pull request for review.",
    steps: [
      { title: "Read the checkout page", detail: "4 files", status: "done" },
      { title: "Found a fixed side padding on the pay button", status: "done" },
      { title: "Edited checkout.css", detail: "+3 −1", status: "done" },
      {
        title: "Added a phone-size visual test",
        detail: "passes",
        status: "done",
      },
      { title: "Open a pull request", status: "waiting" },
    ],
  },
  ready: {
    time: "09:31",
    text: "The draft pull request is ready. Approve and I'll open it and ask Noah Bianchi to review.",
  },
}

export const I7_PLACE = "#announcements · thread"
export const I7_THREAD: DiscordCatchUp = {
  eve: EVE,
  ask: {
    from: { name: "sam_k", initials: "SK" },
    time: "18:00",
    text: "@Eve I was out yesterday, catch me up?",
  },
  catchUp: {
    time: "18:00",
    hours: 24,
    messages: 86,
    topics: [
      {
        title: "Launch moved from Wednesday to Friday",
        activity: "14 replies",
      },
      { title: "The new documentation site is live", activity: "12 reactions" },
      {
        title: "Office hours on Thursday at 17:00",
        activity: "1 open question",
      },
      {
        title:
          "Design review notes for the onboarding screens, with the three options the team still has to choose between",
        activity: "6 replies",
      },
    ],
  },
  question: {
    from: { name: "sam_k", initials: "SK" },
    time: "18:04",
    text: "@Eve why did the launch move?",
  },
  answer: {
    time: "18:04",
    text: [
      "QA found a payment bug on Tuesday afternoon. The fix is merged, and the team moved the launch to Friday to test it on real cards first.",
    ],
    source: "Maya Rossi, Tue 16:20",
  },
  chatter: {
    from: { name: "lena.p", initials: "LP" },
    time: "18:06",
    text: "Friday works better for us anyway, see you all there",
  },
}

export const I8_PLACE = "#acme-code · fix/checkout-padding"
export const I8_CHANNEL: CodeChannel = {
  context: {
    repo: "acme/web",
    branch: "fix/checkout-padding",
    files: 2,
    behind: 3,
    status: "passing",
  },
  ask: {
    from: NOAH,
    time: "14:10",
    text: "@Eve make the pay button easier to tap on phones",
  },
  eve: EVE,
  change: {
    time: "14:12",
    text: "Changed the side padding and set a 44px minimum height, so the button meets the touch target on every phone. Tests pass.",
    file: "src/checkout/checkout.css",
    added: 3,
    removed: 1,
    lines: [
      { kind: "context", text: ".btn-pay {" },
      { kind: "removed", text: "  padding: 8px 24px;" },
      { kind: "added", text: "  padding: 12px 16px;" },
      { kind: "added", text: "  min-height: 44px;" },
      { kind: "context", text: "  width: 100%;" },
      { kind: "added", text: "  touch-action: manipulation;" },
      { kind: "context", text: "}" },
    ],
  },
}

export const I9_PLACE = "Acme Studio · order help"
export const I9_CHANNEL: CustomerChannel = {
  business: "Acme Studio",
  assistant: { name: "Acme Studio", kind: "eve" },
  specialist: { name: "Sofia Marin", initials: "SM" },
  update: {
    time: "09:12",
    text: "Hi Lena, good news: your order is on its way.",
    title: "Order 4471",
    details: [
      { label: "Items", value: "Stoneware mug set, linen napkins" },
      { label: "Shipped", value: "Wed 17 Dec" },
    ],
  },
  question: {
    time: "09:30",
    text: "Can I change the delivery address? I won't be home on Thursday.",
  },
  handoff: {
    time: "09:30",
    text: "Your order has already shipped, so I can't change the address from here. I've asked a specialist to look at the options with you.",
  },
  joinedAt: "09:38",
  reply: {
    time: "09:41",
    text: "Hi Lena, I'm Sofia. I can redirect it to a pickup point near you instead. Which neighbourhood suits you best?",
  },
}

export const I9_EMAIL_CHECK: CustomerEmailCheck = {
  business: "Acme Studio",
  assistant: { name: "Acme Studio", kind: "eve" },
  email: "lena@example.com",
  question: { time: "09:30", text: "Hi, where is my order 4471?" },
  answer: {
    time: "09:30",
    text: "To show your order I need you to confirm your email: the chat now shows a box to get a code.",
  },
  code: "2904",
  resendIn: 32,
}

export const I10_PLACE = "acme/web · pull request #491"
export const I10_MEDIA: PrMedia = {
  pr: {
    number: 491,
    title: "Update pricing page layout",
    author: "eve-agent",
    commits: 2,
    base: "main",
    branch: "eve/pricing-layout",
  },
  eve: EVE_GITHUB,
  check: {
    time: "20 minutes ago",
    text: "Visual check after the change: the three plans now sit side by side, and the comparison table starts above the fold.",
    viewport: "Pricing page at 1440px",
  },
  video: {
    title: "Narrated walkthrough",
    length: "1:12",
    covers: "desktop and phone, light theme",
  },
  ask: {
    from: { name: "maya-r", initials: "MR" },
    time: "12 minutes ago",
    text: "@eve-agent can you record the phone version in dark mode too?",
  },
  answer: {
    time: "11 minutes ago",
    text: "Recording it now. I'll add it to this comment when it's ready, in about five minutes.",
  },
}
