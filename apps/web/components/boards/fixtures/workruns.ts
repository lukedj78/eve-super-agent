import type { CodeRun } from "@/components/screens/workruns/e4-code-run"
import type { FactoryRun } from "@/components/screens/workruns/e5-factory-run"
import type { Investigation } from "@/components/screens/workruns/e6-investigation"
import type { AnalystAnswer } from "@/components/screens/workruns/e7-analyst-answer"
import type { ContentDraft } from "@/components/screens/workruns/e8-content-draft"
import type { Publication } from "@/components/screens/workruns/e9-publication-approval"
import type { Purchase } from "@/components/screens/workruns/e11-purchase-approval"

// Sample data for the boards of area E (agent runs and approvals). Names, companies and sites are invented.

export const RUN_LOAD_ERROR = { digest: "c41b7e02" }

// ---------- E4 · Code run ----------

export const CODE_RUN: CodeRun = {
  title:
    "Fix price rounding in checkout totals for orders paid in several currencies",
  repo: "acme/web",
  branch: "fix/pricing-rounding",
  model: "Claude Sonnet",
  startedBy: "Maya Rossi",
  started: "6 min ago",
  status: "running",
  steps: [
    { title: "Read the issue and the checkout code", detail: "4 files" },
    { title: "Edited src/pricing/round.ts", detail: "+6 −2" },
    { title: "Edited src/checkout/totals.ts", detail: "+3 −1" },
    { title: "Ran the unit tests", detail: "42 passed" },
    { title: "Opened draft pull request #482" },
    { title: "Waiting for the build", status: "running" },
  ],
  files: [
    {
      path: "src/pricing/round.ts",
      added: 6,
      removed: 2,
      lines: [
        {
          kind: "context",
          text: "export function formatPrice(input: Money) {",
          old: 10,
          new: 10,
        },
        {
          kind: "context",
          text: "  const cents = toCents(input)",
          old: 11,
          new: 11,
        },
        { kind: "removed", text: "  return Math.round(cents / 100)", old: 12 },
        { kind: "removed", text: "}", old: 13 },
        { kind: "added", text: "  return Math.round(cents) / 100", new: 12 },
        { kind: "added", text: "}", new: 13 },
        { kind: "added", text: "", new: 14 },
        {
          kind: "added",
          text: "/** No order is charged less than one unit of its currency. */",
          new: 15,
        },
        { kind: "added", text: "export const MIN_PRICE_CENTS = 100", new: 16 },
        { kind: "added", text: "", new: 17 },
        {
          kind: "context",
          text: "export function toCents(input: Money) {",
          old: 14,
          new: 18,
        },
      ],
    },
    {
      path: "src/checkout/totals.ts",
      added: 3,
      removed: 1,
      lines: [
        {
          kind: "context",
          text: "  const subtotal = sum(lines.map(lineTotal))",
          old: 41,
          new: 41,
        },
        {
          kind: "removed",
          text: "  return formatPrice(subtotal + shipping)",
          old: 42,
        },
        {
          kind: "added",
          text: "  const total = Math.max(subtotal + shipping, MIN_PRICE_CENTS)",
          new: 42,
        },
        {
          kind: "added",
          text: "  // Round once, at the end, in cents.",
          new: 43,
        },
        { kind: "added", text: "  return formatPrice(total)", new: 44 },
        { kind: "context", text: "}", old: 43, new: 45 },
      ],
    },
  ],
  pullRequest: { number: 482, title: "Fix price rounding", state: "draft" },
  checks: [
    { name: "Lint", detail: "No problems", state: "passed" },
    { name: "Unit tests", detail: "42 of 42 passed", state: "passed" },
    { name: "Type check", detail: "No errors", state: "passed" },
    { name: "Build", detail: "Started 1 min ago", state: "running" },
  ],
}

export const CODE_RUN_EMPTY: CodeRun = {
  ...CODE_RUN,
  started: "20 s ago",
  steps: [
    { title: "Cloned acme/web", detail: "main" },
    { title: "Reading the issue and the checkout code", status: "running" },
  ],
  files: [],
  pullRequest: undefined,
  checks: [],
}

export const CODE_RUN_FAILED: CodeRun = {
  ...CODE_RUN,
  status: "failed",
  started: "18 min ago",
  steps: [
    ...CODE_RUN.steps.slice(0, 3),
    { title: "Ran the unit tests", detail: "1 failed", status: "error" },
    { title: "Edited src/checkout/totals.ts", detail: "+1 −1" },
    { title: "Ran the unit tests again", detail: "1 failed", status: "error" },
  ],
  checks: [
    { name: "Lint", detail: "No problems", state: "passed" },
    {
      name: "Unit tests",
      detail: "41 of 42 passed: price.spec.ts",
      state: "failed",
    },
    { name: "Build", detail: "Not started", state: "pending" },
  ],
  failure:
    "One test still fails after two tries: a total of 0.995 rounds to 0.99 instead of 1.00. Eve stopped so a person can decide what the rule should be.",
}

// ---------- E5 · Factory run ----------

export const FACTORY_RUN: FactoryRun = {
  number: 2041,
  title: "Round prices in cents at checkout",
  source: "GitHub issue #471",
  started: "9 min ago",
  status: "running",
  stations: [
    { key: "classifier", state: "done", result: "Bug in pricing, medium" },
    {
      key: "researcher",
      state: "done",
      result: "3 files and 2 past fixes found",
    },
    {
      key: "analyst",
      state: "done",
      result: "Root cause: rounding before summing",
    },
    { key: "implementer", state: "done", result: "Patch with 2 new tests" },
    { key: "reviewer", state: "running", result: "Reading the diff" },
  ],
  current: {
    station: "reviewer",
    steps: [
      { title: "Read pull request #483", detail: "3 files" },
      { title: "Checked the change against the analyst's root cause" },
      { title: "Ran the test suite", detail: "118 passed" },
      { title: "Looking for other places that round early", status: "running" },
      { title: "Write the review", status: "pending" },
    ],
  },
  pullRequest: {
    number: 483,
    title: "Round prices in cents",
    repo: "acme/web",
    files: 3,
    added: 24,
    removed: 9,
  },
  clarification: {
    station: "analyst",
    question: "Should prices below $1.00 be allowed?",
    answer:
      "No. The lowest price is $1.00; anything below shows an error at checkout.",
    answeredBy: "Maya Rossi",
  },
}

export const FACTORY_RUN_ASKING: FactoryRun = {
  ...FACTORY_RUN,
  started: "4 min ago",
  status: "paused",
  stations: [
    { key: "classifier", state: "done", result: "Bug in pricing, medium" },
    {
      key: "researcher",
      state: "done",
      result: "3 files and 2 past fixes found",
    },
    {
      key: "analyst",
      state: "asking",
      result: "Needs a rule for small prices",
    },
    { key: "implementer", state: "waiting" },
    { key: "reviewer", state: "waiting" },
  ],
  current: {
    station: "analyst",
    steps: [
      {
        title: "Compared checkout totals with the order history",
        detail: "1,204 orders",
      },
      { title: "Found 37 orders rounded down by one cent" },
      { title: "Found 3 orders priced below $1.00" },
      { title: "Waiting for your answer", status: "running" },
    ],
  },
  pullRequest: undefined,
  clarification: {
    station: "analyst",
    question:
      "Should prices below $1.00 be allowed? Three past orders had them.",
  },
}

export const FACTORY_RUN_FAILED: FactoryRun = {
  ...FACTORY_RUN,
  started: "22 min ago",
  status: "failed",
  stations: [
    { key: "classifier", state: "done", result: "Bug in pricing, medium" },
    {
      key: "researcher",
      state: "done",
      result: "3 files and 2 past fixes found",
    },
    {
      key: "analyst",
      state: "done",
      result: "Root cause: rounding before summing",
    },
    { key: "implementer", state: "failed", result: "Tests failed twice" },
    { key: "reviewer", state: "waiting" },
  ],
  current: {
    station: "implementer",
    steps: [
      { title: "Edited src/pricing/round.ts", detail: "+6 −2" },
      { title: "Ran the test suite", detail: "2 failed", status: "error" },
      { title: "Edited src/checkout/totals.ts", detail: "+3 −1" },
      {
        title: "Ran the test suite again",
        detail: "1 failed",
        status: "error",
      },
    ],
  },
  pullRequest: undefined,
  failure:
    "The implementer's patch failed the tests twice, so the run stopped. A person can restart the station with a hint, or take the branch from here.",
}

// ---------- E6 · Investigation ----------

export const INVESTIGATION: Investigation = {
  question: "Why did signups drop on December 9?",
  askedBy: "Maya Rossi",
  place: "#growth",
  asked: "4 min ago",
  status: "done",
  conclusion: {
    text: "Signups fell 18% from December 9 because verification emails to one large mail provider bounced after its incident, so new people never confirmed their address.",
    confidence: "high",
    next: "Resend the verification email to the 312 people who did not get it, and add the backup mail service for that provider.",
  },
  evidence: [
    {
      source: "Sign-up service logs",
      kind: "logs",
      finding: "312 bounced verification emails, Dec 9 to 11",
      when: "checked 3 min ago",
      state: "supports",
    },
    {
      source: "Mail provider status page",
      kind: "status",
      finding: "Delivery incident open Dec 9, 08:40 to Dec 11, 17:10",
      when: "checked 3 min ago",
      state: "supports",
    },
    {
      source: "Growth dashboard",
      kind: "dashboard",
      finding: "142 signups a day against 173 the week before",
      when: "checked 2 min ago",
      state: "supports",
    },
    {
      source: "Deploy history",
      kind: "deploys",
      finding: "No change to the sign-up flow since Dec 2",
      when: "checked 2 min ago",
      state: "rules-out",
    },
  ],
  steps: [
    { title: "Read the growth dashboard", detail: "30 days" },
    { title: "Searched the sign-up service logs", detail: "12,480 lines" },
    { title: "Read the mail provider's status page" },
    { title: "Checked deploys since December 1", detail: "9 deploys" },
    { title: "Compared bounces with the drop by day" },
  ],
}

export const INVESTIGATION_PARTIAL: Investigation = {
  ...INVESTIGATION,
  conclusion: { ...INVESTIGATION.conclusion!, confidence: "medium" },
  evidence: [
    ...INVESTIGATION.evidence,
    {
      source: "Product analytics",
      kind: "analytics",
      finding: "Did not answer within 60 s",
      when: "tried 2 min ago",
      state: "no-answer",
    },
  ],
  steps: [
    ...INVESTIGATION.steps,
    {
      title: "Queried product analytics",
      detail: "no answer",
      status: "error",
    },
  ],
}

export const INVESTIGATION_RUNNING: Investigation = {
  ...INVESTIGATION,
  asked: "just now",
  status: "running",
  conclusion: undefined,
  checked: { done: 2, total: 4 },
  evidence: INVESTIGATION.evidence.slice(0, 2),
  steps: [
    { title: "Read the growth dashboard", detail: "30 days" },
    { title: "Searched the sign-up service logs", detail: "12,480 lines" },
    { title: "Reading the mail provider's status page", status: "running" },
    { title: "Check deploys since December 1", status: "pending" },
  ],
}

// ---------- E7 · Analyst answer ----------

export const ANALYST_ANSWER: AnalystAnswer = {
  question:
    "Show monthly revenue for the last seven months, with the number of orders.",
  askedBy: "Maya Rossi",
  steps: [
    { title: "Found the orders model in the data catalogue" },
    { title: "Wrote the query", detail: "read only" },
    { title: "Ran the query after your approval", detail: "1.2M rows, 18 s" },
  ],
  summary:
    "Revenue grew 82% since June, to a high of $61.1k in November. December is down 5% so far, with ten days still to come.",
  chart: {
    title: "Revenue by month, 2026",
    description: "In thousands of dollars",
    bars: [
      { label: "Jun", value: 33.6, display: "33.6" },
      { label: "Jul", value: 38.2, display: "38.2" },
      { label: "Aug", value: 35.1, display: "35.1" },
      { label: "Sep", value: 44.0, display: "44.0" },
      { label: "Oct", value: 52.4, display: "52.4" },
      { label: "Nov", value: 61.1, display: "61.1" },
      { label: "Dec", value: 58.3, display: "58.3" },
    ],
  },
  table: {
    head: ["Month", "Revenue", "Orders", "Average order"],
    rows: [
      ["June", "$33,600", "541", "$62.11"],
      ["July", "$38,200", "602", "$63.46"],
      ["August", "$35,100", "566", "$62.01"],
      ["September", "$44,000", "698", "$63.04"],
      ["October", "$52,400", "812", "$64.53"],
      ["November", "$61,100", "948", "$64.45"],
      ["December, to the 21st", "$58,300", "901", "$64.71"],
    ],
  },
  sql: `select date_trunc('month', paid_at) as month,
       sum(total_cents) / 100.0          as revenue,
       count(*)                          as orders
from analytics.orders
where paid_at >= date '2026-06-01'
  and status = 'paid'
group by 1
order by 1;`,
  cost: {
    estimate: "$0.42",
    rows: "1.2M rows",
    time: "about 20 s",
    charged: "$0.41",
  },
}

// ---------- E8 · Content draft ----------

export const CONTENT_DRAFT: ContentDraft = {
  title: "Introducing Acme Studio 2.0",
  kind: "Blog post",
  style: "Announcement",
  version: 3,
  words: 480,
  edited: "10 min ago",
  body: [
    {
      kind: "paragraph",
      text: "Today we are releasing Acme Studio 2.0: a faster editor, shared libraries and a simpler pricing plan. Teams can now work on a single canvas without leaving the browser.",
    },
    { kind: "heading", text: "Twice as fast, from the first click" },
    {
      kind: "paragraph",
      text: "The editor opens large files in under a second and keeps up while ten people draw at once. Undo now works across the whole team's changes, not only your own.",
    },
    { kind: "heading", text: "One library for every project" },
    {
      kind: "paragraph",
      text: "Colours, type and components live in one shared library. Change a colour once and every file that uses it follows, with a note to whoever owns the file.",
    },
    { kind: "heading", text: "Simpler pricing" },
    {
      kind: "paragraph",
      text: "There are now two plans instead of four. Everyone on a paid plan gets shared libraries and unlimited viewers at no extra cost.",
    },
  ],
  verdict: {
    outcome: "revise",
    summary:
      "Three findings to fix before it goes out; the rest follows the brand context.",
    findings: [
      {
        rule: "Claims need a source",
        quote: "Twice as fast, from the first click",
        fix: "Cite the benchmark from the release notes, or say “faster”.",
        severity: "high",
      },
      {
        rule: "No promises on price",
        quote: "at no extra cost",
        fix: "Say what is included in each plan and link to the pricing page.",
        severity: "medium",
      },
      {
        rule: "Say who it is for",
        quote: "Teams can now work on a single canvas",
        fix: "Name the audience once: design teams of any size.",
        severity: "low",
      },
    ],
    passed: [
      "Tone matches the brand context",
      "Title is under 60 characters",
      "Reading level fits the audience",
    ],
  },
}

export const CONTENT_DRAFT_READY: ContentDraft = {
  ...CONTENT_DRAFT,
  version: 4,
  edited: "just now",
  verdict: {
    outcome: "ready",
    summary:
      "Ready to send for approval. Every rule of the brand context passes.",
    findings: [],
    passed: [
      "Claims have a source",
      "No promises on price",
      "Tone matches the brand context",
      "Title is under 60 characters",
      "Reading level fits the audience",
    ],
  },
}

// ---------- E9 · Publication approval ----------

export const PUBLICATION: Publication = {
  request: "Publish the launch post and the December newsletter.",
  destination: "blog.acme.example",
  steps: [
    {
      title: "Collected the entries and their linked assets",
      detail: "4 items",
    },
    { title: "Froze the versions to publish" },
  ],
  items: [
    {
      title: "Introducing Acme Studio 2.0",
      kind: "entry",
      icon: "file-text",
      detail: "Blog post · version 4 · reviewed today",
      change: "new",
    },
    {
      title:
        "December newsletter: what shipped this year and what comes next in the spring",
      kind: "entry",
      icon: "mail",
      detail: "Newsletter · version 2",
      change: "changed",
    },
    {
      title: "studio-2-hero.png",
      kind: "asset",
      icon: "image",
      detail: "Image · 420 KB",
      change: "new",
    },
    {
      title: "studio-2-demo.mp4",
      kind: "asset",
      icon: "film",
      detail: "Video · 3.1 MB",
      change: "new",
    },
  ],
  decided: { by: "Maya Rossi", at: "10:42" },
  failure:
    "The newsletter was refused by the site: its linked video is still processing. The blog post went out; nothing was undone.",
}

export const PUBLICATION_STOPPED: Publication = {
  ...PUBLICATION,
  items: [
    { ...PUBLICATION.items[0]!, result: "published" },
    { ...PUBLICATION.items[1]!, result: "failed" },
    { ...PUBLICATION.items[2]!, result: "published" },
    { ...PUBLICATION.items[3]!, result: "not-published" },
  ],
}

// ---------- E11 · Purchase approval ----------

export const PURCHASE: Purchase = {
  request: "Buy the oak standing desk if it is under $400 delivered.",
  steps: [
    { title: "Compared 4 sellers", detail: "shop.example.com is cheapest" },
    { title: "Added the desk to the cart" },
    { title: "Reached the checkout", detail: "shop.example.com" },
  ],
  item: "oak standing desk, 140 cm",
  seller: "shop.example.com",
  lines: [
    { label: "Item", value: "Standing desk, oak top, 140 × 70 cm, electric" },
    { label: "Subtotal", value: "$329.00" },
    { label: "Shipping", value: "$19.00, arrives Dec 23" },
    { label: "Tax", value: "$27.40" },
  ],
  total: "$375.40",
  card: "Visa •••• 4242",
  checks: [
    "Under your $400 limit",
    "The seller's total matches the cart",
    "Returns accepted for 30 days",
  ],
  decided: { by: "Maya Rossi", at: "10:42", order: "order 88120" },
  changed: { total: "$412.00", limit: "$400" },
}

/** C-4: an incident's investigation, concluded, and the coding task Eve started from it. */
export const INVESTIGATION_FIXED: Investigation = {
  question: "Why were checkout totals off by a few cents?",
  askedBy: "Maya Rossi",
  place: "Texts",
  asked: "14 min ago",
  status: "done",
  conclusion: {
    text: "The pricing code rounds to whole dollars before the cents are added, since the December 9 deploy.",
    confidence: "high",
    next: "Round once, in cents, at the end of the checkout total.",
  },
  evidence: [
    {
      source: "Checkout service logs",
      kind: "logs",
      finding: "1,204 totals ended in .00 since Dec 9",
      when: "checked 12 min ago",
      state: "supports",
    },
    {
      source: "Deploy history",
      kind: "deploys",
      finding: "src/pricing/round.ts changed on Dec 9",
      when: "checked 10 min ago",
      state: "supports",
    },
  ],
  steps: [
    { title: "Read the checkout logs", detail: "Dec 8 to 12" },
    { title: "Checked the deploys", detail: "3 deploys" },
    { title: "Started a coding task", detail: "acme/web" },
  ],
  fixes: [
    {
      id: "c4",
      title: "Round prices in cents at checkout",
      repo: "acme/web",
      status: "done",
      pullRequest: { number: 483, state: "draft" },
    },
  ],
}

export const CODE_RUN_FROM_INVESTIGATION: CodeRun = {
  ...CODE_RUN,
  investigation: INVESTIGATION_FIXED.question,
}
