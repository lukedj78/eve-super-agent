import type { Repo, RepoNote } from "@/components/screens/memory/f9-repo-memory"
import type {
  BrandContext,
  BrandProposal,
} from "@/components/screens/memory/f8-brand-context"
import type { Asset } from "@/components/screens/memory/f7-library"
import type { Workstream } from "@/components/screens/memory/f11-workstreams"
import type {
  Memory,
  MemorySettings,
} from "@/components/screens/memory/f1-personal-memory"
import type {
  MemorySuggestion,
  TeamMemory,
} from "@/components/screens/memory/f2-team-memory"
import type { FoundMemory } from "@/components/screens/memory/f3-import-memory"
import type { Skill, SkillDetail } from "@/components/screens/memory/f4-skills"
import type {
  Schedule,
  ScheduleDraft,
  ScheduleRun,
} from "@/components/screens/memory/f5-schedules"
import type { Citation, Source } from "@/components/screens/memory/f6-sources"
import type {
  DataModel,
  DataModelDetail,
} from "@/components/screens/memory/f10-data-catalogue"

// Sample data for the boards of area F (memory and knowledge). Names, companies and addresses are invented.

export const LOAD_ERROR = { digest: "f3a81c07" }

// F1 · Personal memory
export const MEMORIES: readonly Memory[] = [
  {
    id: "m1",
    text: "Prefers short answers with bullet points",
    category: "preferences",
    learned: "Dec 3",
    source: { kind: "chat", label: "Weekly report format" },
  },
  {
    id: "m2",
    text: "Works in the Europe/Rome time zone and does not take calls before 9:30",
    category: "preferences",
    learned: "Nov 20",
    source: { kind: "you" },
  },
  {
    id: "m3",
    text: "Writes to customers in English, to the team in Italian",
    category: "preferences",
    learned: "Nov 12",
    source: { kind: "import" },
  },
  {
    id: "m4",
    text: "Noah Bianchi is the design lead at Northwind Studio",
    category: "people",
    learned: "Dec 1",
    source: { kind: "chat", label: "Studio 2.0 kickoff" },
  },
  {
    id: "m5",
    text: "Giulia Ferri approves every invoice above €2,000",
    category: "people",
    learned: "Nov 28",
    source: { kind: "chat", label: "November invoices" },
  },
  {
    id: "m6",
    text: "The Studio 2.0 launch is on January 12 and the press kit must be ready a week earlier, with the new screenshots and the pricing table reviewed by finance",
    category: "projects",
    learned: "Dec 10",
    source: { kind: "chat", label: "Launch plan" },
  },
  {
    id: "m7",
    text: "Sends the weekly digest to the sales channel every Friday",
    category: "work",
    learned: "Oct 30",
    source: { kind: "chat", label: "Friday digest" },
  },
]

export const MEMORY_SETTINGS: MemorySettings = { save: true, askFirst: true }

// F2 · Team and channel memory
export const TEAM_MEMORIES: readonly TeamMemory[] = [
  {
    id: "t1",
    text: "Our brand voice is friendly and concise; never promise a delivery date",
    scope: { kind: "workspace" },
    author: { name: "Maya Rossi" },
    updated: "Dec 8",
  },
  {
    id: "t2",
    text: "Support escalations go to the leads in #support-leads within one hour",
    scope: { kind: "channel", name: "#support" },
    author: { name: "Noah Bianchi" },
    updated: "Dec 2",
  },
  {
    id: "t3",
    text: "Release freeze starts on December 20 and ends on January 7",
    scope: { kind: "channel", name: "#eng" },
    author: { name: "Maya Rossi" },
    updated: "Dec 14",
  },
  {
    id: "t4",
    text: "Invoices above €2,000 need Giulia Ferri’s approval before they are paid",
    scope: { kind: "workspace" },
    author: { name: "Eve", agent: true },
    updated: "Nov 28",
  },
  {
    id: "t5",
    text: "The weekly digest goes out on Fridays at 16:00 with the numbers from the dashboard",
    scope: { kind: "channel", name: "#sales" },
    author: { name: "Eve", agent: true },
    updated: "Nov 21",
  },
  {
    id: "t6",
    text: "Customer names are never written in public channels",
    scope: { kind: "workspace" },
    author: { name: "Luca Moretti" },
    updated: "Oct 30",
  },
]

export const MEMORY_SUGGESTIONS: readonly MemorySuggestion[] = [
  {
    id: "s1",
    text: "Refunds under €50 can be approved by any support agent",
    channel: "#support",
    heard: "Dec 15",
  },
  {
    id: "s2",
    text: "The staging database resets every night at 02:00",
    channel: "#eng",
    heard: "Dec 14",
  },
]

// F3 · Import memory
export const IMPORT_TEXT =
  "Prefers morning meetings.\nWorks with the design team at Northwind Studio.\nUses metric units.\n{{settings: tone=4}}\nPrefers short answers with bullet points."

export const FOUND_MEMORIES: readonly FoundMemory[] = [
  {
    id: "i1",
    text: "Prefers meetings in the morning",
    category: "preferences",
    checked: true,
  },
  {
    id: "i2",
    text: "Works with the design team at Northwind Studio",
    category: "people",
    checked: true,
  },
  {
    id: "i3",
    text: "Uses metric units",
    category: "preferences",
    checked: false,
  },
  {
    id: "i4",
    text: "Prefers short answers with bullet points",
    category: "preferences",
    checked: false,
    known: true,
  },
]

// F4 · Skills and runbooks
export const SKILLS: readonly Skill[] = [
  {
    id: "k1",
    name: "Weekly metrics report",
    version: 4,
    uses: 12,
    status: "review",
  },
  {
    id: "k2",
    name: "Customer refund reply",
    version: 2,
    uses: 5,
    status: "active",
  },
  { id: "k3", name: "Release checklist", version: 1, uses: 0, status: "draft" },
  {
    id: "k4",
    name: "Onboard a new customer from the signed order form to the first kickoff call",
    version: 3,
    uses: 8,
    status: "active",
  },
  {
    id: "k5",
    name: "Monthly invoice reconciliation",
    version: 6,
    uses: 14,
    status: "active",
  },
  {
    id: "k6",
    name: "Incident summary for the status page",
    version: 2,
    uses: 3,
    status: "active",
  },
]

export const SKILL_DETAIL: SkillDetail = {
  id: "k1",
  name: "Weekly metrics report",
  summary:
    "Signups, revenue and churn for the past week, compared with the week before, posted to #team.",
  trigger:
    "Every Monday morning, or when someone asks for “the weekly numbers”.",
  steps: [
    "Pull signups and revenue from the dashboard for the past seven days",
    "Compare each figure with the week before and mark changes above 10%",
    "Write three lines on what moved and why, no more",
    "Post the summary to #team and pin it until the next one",
  ],
  current: 4,
  versions: [
    {
      version: 4,
      date: "Dec 12",
      author: { name: "Eve", agent: true },
      note: "Marks changes above 10%",
    },
    {
      version: 3,
      date: "Nov 28",
      author: { name: "Maya Rossi" },
      note: "Posts to #team instead of email",
    },
    {
      version: 2,
      date: "Nov 5",
      author: { name: "Maya Rossi" },
      note: "Adds revenue",
    },
    {
      version: 1,
      date: "Oct 21",
      author: { name: "Noah Bianchi" },
      note: "First version",
    },
  ],
  proposal: {
    version: 5,
    note: "Adds the churn rate and a link to the cancelled accounts. Waiting for your review.",
  },
}

// F5 · Scheduled tasks
export const SCHEDULES: readonly Schedule[] = [
  {
    id: "r1",
    name: "Weekly metrics report",
    cadence: "Every Monday at 08:00",
    next: "Dec 21, 08:00",
    last: { status: "done", when: "Dec 14" },
    active: true,
  },
  {
    id: "r2",
    name: "Check the invoices inbox and file what arrived",
    cadence: "Weekdays at 09:00",
    next: "Tomorrow, 09:00",
    last: { status: "done", when: "Today" },
    active: true,
  },
  {
    id: "r3",
    name: "Competitor pricing scan",
    cadence: "Every day at 07:00",
    next: "Tomorrow, 07:00",
    last: { status: "waiting", when: "Today" },
    active: true,
  },
  {
    id: "r4",
    name: "Snapshot of the shared files",
    cadence: "Every Friday at 18:00",
    next: "Dec 18, 18:00",
    last: { status: "failed", when: "Dec 11" },
    active: false,
  },
  {
    id: "r5",
    name: "Remind the team about timesheets",
    cadence: "Last day of the month at 16:00",
    next: "Dec 31, 16:00",
    active: true,
  },
]

export const SCHEDULE_RUN: ScheduleRun = {
  scheduleId: "r1",
  name: "Weekly metrics report",
  when: "Monday Dec 14, 08:00",
  duration: "2 min",
  status: "done",
  sentTo: "#team",
  output: [
    "Signups 412 (up 14% on the week before), revenue €18,240 (up 3%).",
    "The jump in signups comes from the Studio 2.0 waitlist page, live since Tuesday.",
    "Churn is flat at 1.8%. Nothing needs your attention this week.",
  ],
}

export const SCHEDULE_RUN_WAITING: ScheduleRun = {
  scheduleId: "r3",
  name: "Competitor pricing scan",
  when: "Today, 07:00",
  duration: "4 min",
  status: "waiting",
  output: [
    "Two of the three pricing pages are unchanged since yesterday.",
    "Fabrikam added a new Team plan at €29 per seat, with the same limits as our Pro plan.",
  ],
  question: {
    text: "Should I add the new Fabrikam plan to Friday’s pricing report, and keep watching it daily?",
    options: ["Add it and keep watching", "Add it once", "Skip it"],
  },
}

export const SCHEDULE_DRAFT: ScheduleDraft = {
  task: "Check the pricing pages of Fabrikam, Contoso and Tailspin and tell me what changed since last week",
  repeat: "weekly",
  day: "mon",
  time: "08:30",
  deliver: "chat",
  askFirst: true,
}

// F6 · Company context sources
export const SOURCES: readonly Source[] = [
  {
    id: "c1",
    name: "Company handbook",
    kind: "drive",
    location: "Shared drive › People › Handbook",
    items: 184,
    synced: "12 min ago",
    status: "synced",
    audience: "Everyone",
  },
  {
    id: "c2",
    name: "Support wiki",
    kind: "notion",
    location: "Northwind › Support",
    items: 92,
    synced: "1 hour ago",
    status: "synced",
    audience: "Everyone",
  },
  {
    id: "c3",
    name: "Product documentation",
    kind: "website",
    location: "docs.northwind.example",
    items: 61,
    synced: "Now",
    status: "syncing",
    audience: "Everyone",
  },
  {
    id: "c4",
    name: "Help centre articles",
    kind: "helpdesk",
    location: "help.northwind.example",
    items: 140,
    synced: "Yesterday",
    status: "synced",
    audience: "Support team",
  },
  {
    id: "c5",
    name: "Sales decks and the price lists for resellers in Europe and the Middle East",
    kind: "drive",
    location: "Shared drive › Sales › Decks",
    items: 37,
    synced: "2 hours ago",
    status: "synced",
    audience: "Sales team",
  },
  {
    id: "c6",
    name: "Announcements",
    kind: "channels",
    location: "#announcements, #releases",
    items: 412,
    synced: "Dec 2",
    status: "paused",
    audience: "Everyone",
  },
]

/** The same sources after the Sales folder stopped answering. */
export const SOURCES_BROKEN: readonly Source[] = SOURCES.map((source) =>
  source.id === "c5" ? { ...source, synced: "Dec 14", status: "error" } : source
)

export const SOURCE_PROBLEM = {
  sourceId: "c5",
  message:
    "Eve lost access to the Sales folder on Dec 14. Answers still use what it read before then. Reconnect with an account that can open the folder.",
}

export const CITATIONS: readonly Citation[] = [
  {
    id: "q1",
    quote: "Refunds are available within 30 days of payment, for any plan.",
    source: "Company handbook",
    place: "Refund policy, page 4",
    askedBy: "Noah Bianchi",
    when: "today",
  },
  {
    id: "q2",
    quote: "Exports run nightly and keep 90 days of history.",
    source: "Product documentation",
    place: "Data export",
    askedBy: "Maya Rossi",
    when: "yesterday",
  },
  {
    id: "q3",
    quote: "Escalate a ticket to tier 2 after two replies without a fix.",
    source: "Support wiki",
    place: "Escalations",
    askedBy: "Giulia Ferri",
    when: "Dec 15",
  },
  {
    id: "q4",
    quote: "Annual plans are billed in advance and renew automatically.",
    source: "Help centre articles",
    place: "Billing basics",
    askedBy: "Luca Moretti",
    when: "Dec 14",
  },
]

// F10 · Data catalogue
export const DATA_MODELS: readonly DataModel[] = [
  {
    id: "d1",
    name: "orders",
    description: "One row per paid order, with its amount and plan",
    columns: 14,
    access: "allowed",
  },
  {
    id: "d2",
    name: "customers",
    description: "Accounts, their plan and the date they joined",
    columns: 11,
    access: "allowed",
  },
  {
    id: "d3",
    name: "product_events",
    description: "What people do in the product, one row per action",
    columns: 22,
    access: "ask",
  },
  {
    id: "d4",
    name: "subscriptions",
    description: "Plan changes, renewals and cancellations",
    columns: 9,
    access: "allowed",
  },
  {
    id: "d5",
    name: "support_tickets",
    description:
      "Tickets from the help centre with their first reply time and the satisfaction score left by the customer",
    columns: 17,
    access: "allowed",
  },
  {
    id: "d6",
    name: "payouts",
    description: "Payments to resellers; finance only",
    columns: 9,
    access: "blocked",
  },
]

export const DATA_MODEL_DETAIL: DataModelDetail = {
  id: "d1",
  name: "orders",
  description:
    "One row per paid order. Refunded orders stay, with refunded_at set; amounts are in cents, in the currency of the order.",
  location: "Warehouse › analytics",
  size: "1.2 million rows",
  updated: "Dec 9",
  access: "allowed",
  columns: [
    { name: "order_id", type: "uuid", description: "The order, unique" },
    {
      name: "customer_id",
      type: "uuid",
      description: "Who paid; joins customers",
    },
    {
      name: "amount_cents",
      type: "integer",
      description: "Total paid, tax included",
    },
    { name: "currency", type: "text", description: "EUR, USD or GBP" },
    { name: "plan", type: "text", description: "Starter, Pro or Team" },
    {
      name: "paid_at",
      type: "timestamp",
      description: "When the payment went through, in UTC",
    },
    {
      name: "refunded_at",
      type: "timestamp",
      description: "Empty unless refunded",
    },
  ],
  examples: [
    "How much did we sell in November, by plan?",
    "Which customers paid more than €5,000 this year?",
    "What share of orders was refunded last quarter?",
  ],
}

// F11 · Ongoing work
export const WORKSTREAMS: readonly Workstream[] = [
  {
    id: "w1",
    name: "Studio 2.0 launch",
    status: "waiting",
    summary:
      "The blog post and the press kit are drafted. The pricing table is waiting for finance.",
    next: "Your review of the blog post, due Dec 18",
    touched: "Dec 15",
    chats: 7,
  },
  {
    id: "w2",
    name: "Team offsite in March",
    status: "active",
    summary:
      "Three venues near Lake Como shortlisted, all under budget for 24 people.",
    next: "Ask the team to vote by Friday",
    touched: "Dec 12",
    chats: 4,
  },
  {
    id: "w3",
    name: "November invoice reconciliation",
    status: "paused",
    summary:
      "41 of 46 invoices matched. Five are waiting for the next bank export.",
    next: "Resume when the export arrives",
    touched: "Dec 5",
    chats: 3,
  },
  {
    id: "w4",
    name: "Hiring a support lead for the Milan office, from the job post to the final interviews",
    status: "active",
    summary:
      "The job post is live on two boards; 18 applications so far, 4 shortlisted.",
    next: "Book first calls for next week",
    touched: "Dec 14",
    chats: 5,
  },
  {
    id: "w5",
    name: "Help centre rewrite",
    status: "active",
    summary:
      "12 of 30 articles rewritten in the new tone; the billing section is next.",
    touched: "Dec 11",
    chats: 6,
  },
  {
    id: "w6",
    name: "Renewal of the office lease",
    status: "waiting",
    summary:
      "The landlord sent the new terms: rent up 4%, three years instead of five.",
    next: "Decide whether to counter by Dec 20",
    touched: "Dec 9",
    chats: 2,
  },
]

// F7 · Library
export const ASSETS: readonly Asset[] = [
  {
    id: "a1",
    name: "studio-2-hero-banner.png",
    kind: "image",
    format: "PNG · 1.4 MB",
    created: "Dec 15",
    author: { name: "Eve", agent: true },
    chat: "Launch visuals",
  },
  {
    id: "a2",
    name: "launch-blog-post.md",
    kind: "document",
    format: "Markdown · 12 KB",
    created: "Dec 14",
    author: { name: "Eve", agent: true },
    chat: "Launch plan",
  },
  {
    id: "a3",
    name: "revenue-q4-by-plan.csv",
    kind: "data",
    format: "CSV · 86 KB",
    created: "Dec 12",
    author: { name: "Eve", agent: true },
    chat: "Q4 numbers",
  },
  {
    id: "a4",
    name: "onboarding-demo.mp4",
    kind: "video",
    format: "MP4 · 48 MB",
    created: "Dec 10",
    author: { name: "Noah Bianchi" },
  },
  {
    id: "a5",
    name: "northwind-brand-kit-2027-final-with-the-new-logo-and-colours.pdf",
    kind: "document",
    format: "PDF · 6.2 MB",
    created: "Dec 3",
    author: { name: "Maya Rossi" },
  },
  {
    id: "a6",
    name: "pricing-comparison-chart.svg",
    kind: "image",
    format: "SVG · 32 KB",
    created: "Dec 1",
    author: { name: "Eve", agent: true },
    chat: "Competitor pricing scan",
  },
  {
    id: "a7",
    name: "offsite-venues.xlsx",
    kind: "data",
    format: "Excel · 44 KB",
    created: "Nov 28",
    author: { name: "Eve", agent: true },
    chat: "Team offsite",
  },
  {
    id: "a8",
    name: "press-release-draft.docx",
    kind: "document",
    format: "Word · 28 KB",
    created: "Nov 26",
    author: { name: "Giulia Ferri" },
  },
]

// F8 · Brand context
export const BRAND: BrandContext = {
  version: 7,
  updated: "Dec 14",
  author: { name: "Maya Rossi" },
  sections: [
    {
      id: "voice",
      title: "Voice",
      body: "Northwind Studio sounds friendly and precise. Short sentences, plain words, no exclamation marks. We explain before we sell.",
    },
    {
      id: "words",
      title: "Words we use and avoid",
      body: "Say “people” and “teams”, not “users”. Never promise a date we cannot keep, and never call a feature “magic”.",
    },
    {
      id: "audience",
      title: "Audience",
      body: "Design and product teams of 10 to 200 people in Europe, who already use two or three tools and are tired of switching.",
    },
    {
      id: "visual",
      title: "Visual rules",
      body: "White backgrounds, one neon yellow accent for the main action, photos of real workspaces. The logo always on white or near black.",
    },
  ],
  versions: [
    {
      version: 7,
      date: "Dec 14",
      author: { name: "Maya Rossi" },
      note: "Adds the audience",
    },
    {
      version: 6,
      date: "Nov 30",
      author: { name: "Eve", agent: true },
      note: "Approved by Maya Rossi: words to avoid",
    },
    {
      version: 5,
      date: "Nov 2",
      author: { name: "Noah Bianchi" },
      note: "New visual rules",
    },
    {
      version: 4,
      date: "Oct 18",
      author: { name: "Maya Rossi" },
      note: "First full draft",
    },
  ],
}

export const BRAND_PROPOSAL: BrandProposal = {
  reason:
    "Three reviewers changed “users” to “people” in last week’s drafts, and the new pricing page says “teams of 5 to 200”.",
  changes: [
    {
      section: "Words we use and avoid",
      removed: "Say “people” and “teams”, not “users”.",
      added:
        "Say “people” and “teams”, never “users”, also in headings and buttons.",
    },
    {
      section: "Audience",
      removed: "Design and product teams of 10 to 200 people in Europe,",
      added: "Design and product teams of 5 to 200 people in Europe,",
    },
  ],
}

// F9 · Repository memory
export const REPOS: readonly Repo[] = [
  { id: "web", name: "northwind/web" },
  { id: "api", name: "northwind/api" },
  { id: "docs", name: "northwind/docs" },
]

export const REPO_NOTES: readonly RepoNote[] = [
  {
    id: "n1",
    kind: "build",
    text: "Run pnpm test before opening a pull request; the CI does not run the browser tests",
    learned: "Dec 12",
    from: "PR #412",
    author: { name: "Eve", agent: true },
  },
  {
    id: "n2",
    kind: "build",
    text: "The app needs Node 22; the lockfile breaks on older versions",
    learned: "Dec 2",
    from: "run of Dec 2",
    author: { name: "Eve", agent: true },
  },
  {
    id: "n3",
    kind: "style",
    text: "Named exports only, no default exports, except for Next.js pages and layouts",
    learned: "Nov 29",
    from: "review on PR #398",
    author: { name: "Noah Bianchi" },
  },
  {
    id: "n4",
    kind: "style",
    text: "Every new screen ships with its loading and empty states in the same pull request, with screenshots in light and dark at both sizes",
    learned: "Nov 20",
    from: "review on PR #377",
    author: { name: "Maya Rossi" },
  },
  {
    id: "n5",
    kind: "release",
    text: "Releases are tagged from main on Thursdays after 14:00",
    learned: "Nov 14",
    from: "PR #360",
    author: { name: "Eve", agent: true },
  },
  {
    id: "n6",
    kind: "gotcha",
    text: "The staging database resets every night at 02:00; do not rely on test data from the day before",
    learned: "Nov 8",
    from: "run of Nov 8",
    author: { name: "Eve", agent: true },
  },
  {
    id: "n7",
    kind: "gotcha",
    text: "Image uploads above 10 MB time out on the preview deployments only",
    learned: "Oct 31",
    from: "PR #341",
    author: { name: "Giulia Ferri" },
  },
]
