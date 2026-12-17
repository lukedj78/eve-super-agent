import type { Task } from "@/components/screens/work/e1-tasks"
import type { ApiEndpoint } from "@/components/screens/work/e2-api-docs"
import type { DriveFile, DriveSnapshot } from "@/components/screens/work/e3-files"
import type { Watch, WatchAlert } from "@/components/screens/work/e10-watches"
import type { ServiceCheck, ServiceStatus, StatsResult } from "@/components/screens/work/e12-service-status"
import type { AgentRun, RunEvent, RunStats } from "@/components/screens/work/e13-runs"
import type { FactoryPullRequest, FactoryRepo, FactoryWeek } from "@/components/screens/work/e15-factory"
import type { BoardThread, ThreadMessage } from "@/components/screens/work/e16-board"

// Sample data for the boards of area E (work surfaces). Names and companies are invented.

export const TASKS: readonly Task[] = [
  { id: "t1", title: "Draft the Q4 launch announcement", owner: { name: "Eve", agent: true }, due: "Dec 18", status: "open" },
  { id: "t2", title: "Review the pricing page copy", owner: { name: "Maya Rossi" }, due: "Dec 19", status: "open" },
  { id: "t3", title: "Reconcile November invoices", owner: { name: "Eve", agent: true }, due: "Dec 12", status: "done" },
  { id: "t4", title: "Book a venue for the team offsite", owner: { name: "Maya Rossi" }, due: "Dec 15", status: "overdue" },
  { id: "t5", title: "Update brand colours in the design file", owner: { name: "Noah Bianchi" }, due: "Dec 22", status: "open" },
  { id: "t6", title: "Send the weekly digest to the sales channel", owner: { name: "Eve", agent: true }, due: "Dec 20", status: "open" },
]

export const LOAD_ERROR = { digest: "e7f2a91c" }

// E2 · API docs
export const API_BASE = "https://acme-studio.example.com/api"
export const API_ENDPOINTS: readonly ApiEndpoint[] = [
  { id: "a1", group: "Tasks", method: "GET", path: "/api/tasks", summary: "List the workspace's tasks, newest first. Filter with ?status=open or ?status=done.", status: 200, response: '{\n  "tasks": [\n    { "id": "t_1042", "title": "Review the pricing page copy", "status": "open" }\n  ]\n}' },
  { id: "a2", group: "Tasks", method: "POST", path: "/api/tasks", summary: "Create a task in the Acme Studio workspace. People and Eve see it on the Tasks page at once.", request: '{\n  "title": "Review the pricing page copy",\n  "due": "2026-12-19",\n  "owner": "maya.rossi"\n}', status: 201, response: '{\n  "id": "t_1042",\n  "status": "open",\n  "created_at": "2026-12-17T09:12:00Z"\n}' },
  { id: "a3", group: "Tasks", method: "PATCH", path: "/api/tasks/{id}", summary: "Change a task's title, due date or status.", request: '{ "status": "done" }', status: 200, response: '{ "id": "t_1042", "status": "done" }' },
  { id: "a4", group: "Tasks", method: "DELETE", path: "/api/tasks/{id}", summary: "Delete a task. When Eve does it from the chat, it asks first.", status: 204, response: "(no content)" },
  { id: "a5", group: "Tasks", method: "GET", path: "/api/workspaces/{workspaceId}/tasks/{taskId}/history", summary: "Every change made to a task, by people and by Eve, oldest first.", status: 200, response: '{\n  "changes": [\n    { "by": "eve", "field": "status", "to": "done" }\n  ]\n}' },
  { id: "a6", group: "Statistics", method: "POST", path: "/api/stats", summary: "Count, mean, median, lowest, highest and spread of a list of numbers.", request: '{ "values": [12, 18, 9, 31, 22, 27, 15] }', status: 200, response: '{ "count": 7, "mean": 19.14, "median": 18 }' },
  { id: "a7", group: "Text", method: "POST", path: "/api/text/analyze", summary: "Words, sentences, reading time and tone of a text.", request: '{ "text": "Today we are releasing a faster editor." }', status: 200, response: '{ "words": 7, "sentences": 1, "tone": "neutral" }' },
]

// E12 · Service status
export const SERVICE_STATUS: ServiceStatus = {
  health: "healthy",
  checkedAt: "1 min ago",
  version: "v1.8.2",
  deployedOn: "Dec 15",
  uptime: "99.98%",
  latencyP95: "142 ms",
  requestsToday: "1,284",
}
export const SERVICE_CHECKS: readonly ServiceCheck[] = [
  { id: "c1", at: "Today 10:25", latency: "118 ms", result: "ok" },
  { id: "c2", at: "Today 10:20", latency: "131 ms", result: "ok" },
  { id: "c3", at: "Today 10:15", latency: "864 ms", result: "slow" },
  { id: "c4", at: "Today 10:10", latency: "126 ms", result: "ok" },
  { id: "c5", at: "Today 10:05", latency: "—", result: "failed" },
  { id: "c6", at: "Today 10:00", latency: "122 ms", result: "ok" },
]
export const STATS_VALUES = "12, 18, 9, 31, 22, 27, 15"
export const STATS_RESULT: StatsResult = { count: 7, mean: 19.14, median: 18, min: 9, max: 31, stdDev: 7.47 }

// E3 · Files
export const DRIVE_FILES: readonly DriveFile[] = [
  { id: "f1", name: "brand-guidelines.pdf", kind: "pdf", size: "2.4 MB", changedAt: "Today 09:40", changedBy: "Eve", state: "changed" },
  { id: "f2", name: "launch-notes.md", kind: "text", size: "8 KB", changedAt: "Today 08:15", changedBy: "Eve", state: "new" },
  { id: "f3", name: "pricing-table.csv", kind: "sheet", size: "31 KB", changedAt: "Dec 14", changedBy: "Maya Rossi", state: "saved" },
  { id: "f4", name: "invoice-november-acme-studio-final-signed-by-both-parties.xlsx", kind: "sheet", size: "112 KB", changedAt: "Today 10:02", changedBy: "Eve", state: "changed" },
  { id: "f5", name: "offsite-venue-shortlist.docx", kind: "doc", size: "46 KB", changedAt: "Dec 13", changedBy: "Noah Bianchi", state: "saved" },
  { id: "f6", name: "hero-banner.png", kind: "image", size: "420 KB", changedAt: "Dec 12", changedBy: "Maya Rossi", state: "saved" },
  { id: "f7", name: "q4-board-summary.pdf", kind: "pdf", size: "1.1 MB", changedAt: "Dec 11", changedBy: "Eve", state: "saved" },
]
export const DRIVE_SNAPSHOT: DriveSnapshot = { takenAt: "Dec 14, 09:12", files: 24, size: "38.2 MB", unsaved: 3 }
export const DRIVE_FILES_SAVING: readonly DriveFile[] = DRIVE_FILES.map((file) =>
  file.state === "changed" || file.state === "new" ? { ...file, state: "saving" } : file,
)

// E13 · Agent runs
export const RUNS: readonly AgentRun[] = [
  { id: "r1", title: "Download the November invoice from the billing portal", startedAt: "Today 08:30", duration: "4 m 02 s", outcome: "needs-you", sites: ["billing.example.com", "login.example.com"], askedBy: "Maya Rossi", channel: "Slack" },
  { id: "r2", title: "Check competitor pricing", startedAt: "Today 09:10", duration: "2 m 14 s", outcome: "succeeded", sites: ["shop.example.com", "store.example.net", "deals.example.org"], askedBy: "Noah Bianchi", channel: "the chat" },
  { id: "r3", title: "Fill in the supplier onboarding form", startedAt: "Today 07:55", duration: "—", outcome: "running", sites: ["supplier.example.com"], askedBy: "Maya Rossi", channel: "the chat" },
  { id: "r4", title: "Book meeting room 3 for Thursday", startedAt: "Yesterday 16:20", duration: "51 s", outcome: "failed", sites: ["rooms.example.com"], askedBy: "Giulia Neri", channel: "Slack" },
  { id: "r5", title: "Renew the domain for acme-studio", startedAt: "Mon 11:05", duration: "3 m 40 s", outcome: "succeeded", sites: ["registrar.example.com"], askedBy: "Noah Bianchi", channel: "email" },
  { id: "r6", title: "Export last month's ad spend", startedAt: "Mon 09:30", duration: "1 m 58 s", outcome: "succeeded", sites: ["ads.example.com", "reports.example.com"], askedBy: "Eve", channel: "a schedule" },
]
export const RUN_STATS: RunStats = { runs: 23, successRate: "87%", medianDuration: "2 m 10 s", needsYou: 1 }
export const RUN_EVENTS: readonly RunEvent[] = [
  { id: "e1", at: "08:30:02", kind: "open", title: "Opened the billing portal", detail: "billing.example.com" },
  { id: "e2", at: "08:30:09", kind: "read", title: "Read the dashboard", detail: "Found Invoices in the menu" },
  { id: "e3", at: "08:30:11", kind: "click", title: "Clicked Invoices" },
  { id: "e4", at: "08:30:18", kind: "type", title: "Searched for November 2026" },
  { id: "e5", at: "08:30:26", kind: "click", title: "Clicked Download PDF" },
  { id: "e6", at: "08:30:40", kind: "wait", title: "Sign-in asked again before downloading", detail: "login.example.com", state: "waiting" },
]

// E10 · Watches
export const WATCHES: readonly Watch[] = [
  { id: "w1", title: "Standing desk, oak, 140 cm", site: "shop.example.com", kind: "price", condition: "Price below €350", last: "€329 today", every: "every 6 h", state: "triggered" },
  { id: "w2", title: "Noise-cancelling headphones", site: "store.example.net", kind: "stock", condition: "Back in stock", last: "Out of stock", every: "every hour", state: "active" },
  { id: "w3", title: "Flight Amsterdam to Lisbon, 14 to 18 February, two adults, hand luggage only", site: "flights.example.com", kind: "price", condition: "Price below €120", last: "€164", every: "every 6 h", state: "active" },
  { id: "w4", title: "Competitor pricing page", site: "rival.example.org", kind: "custom", condition: "Any change", last: "No change", every: "once a day", state: "active" },
  { id: "w5", title: "Conference early-bird tickets", site: "events.example.com", kind: "stock", condition: "Tickets on sale", last: "Not on sale", every: "once a day", state: "paused" },
  { id: "w6", title: "Supplier price list", site: "supplier.example.com", kind: "custom", condition: "New version", last: "Page not found", every: "once a day", state: "failing" },
]
export const WATCH_ALERTS: readonly WatchAlert[] = [
  { id: "al1", title: "Standing desk is €329", detail: "Was €389", at: "2 h ago" },
  { id: "al2", title: "Headphones briefly back in stock", detail: "Sold out again in 40 min", at: "Mon" },
  { id: "al3", title: "Competitor changed its prices", detail: "Team plan now €18", at: "Dec 12" },
]

// E15 · Factory
export const FACTORY_WEEK: FactoryWeek = {
  range: "Dec 11 to Dec 17",
  threads: { value: "128", delta: "+14%", trend: "up" },
  messages: { value: "412", delta: "+9%", trend: "up" },
  answered: { value: "94%", delta: "−2 pts", trend: "down" },
  firstReply: { value: "3 min", delta: "−1 min", trend: "down" },
}
export const FACTORY_PRS: readonly FactoryPullRequest[] = [
  { id: "p1", number: 483, title: "Round prices in cents so checkout totals match the cart", repo: "acme/web", updated: "2 h ago", state: "draft" },
  { id: "p2", number: 479, title: "Add retry to the payment webhook", repo: "acme/api", updated: "5 h ago", state: "open" },
  { id: "p3", number: 477, title: "Fix typo on the pricing page", repo: "acme/web", updated: "Yesterday", state: "merged" },
  { id: "p4", number: 52, title: "Onboard the factory", repo: "acme/docs", updated: "Yesterday", state: "open" },
  { id: "p5", number: 474, title: "Upgrade the date library", repo: "acme/api", updated: "Mon", state: "closed" },
]
export const FACTORY_COUNTS = { open: 7, merged: 21, closed: 3 }
export const FACTORY_REPOS: readonly FactoryRepo[] = [
  { id: "g1", name: "acme/web", detail: "Onboarded Dec 2 · 4 open pull requests", state: "active" },
  { id: "g2", name: "acme/api", detail: "Onboarded Dec 9 · 2 open pull requests", state: "active" },
  { id: "g3", name: "acme/docs", detail: "Setup pull request waiting for review", state: "onboarding" },
  { id: "g4", name: "acme/mobile", detail: "Setup checks failed on Dec 15", state: "failed" },
]
export const FACTORY_REPOS_ONBOARDING: readonly FactoryRepo[] = [
  ...FACTORY_REPOS,
  { id: "g5", name: "acme/billing", detail: "Opening the setup pull request", state: "onboarding" },
]

// E16 · Board
export const BOARD_THREADS: readonly BoardThread[] = [
  { id: "b1", source: "github", title: "#471 Prices round wrong on checkout", place: "acme/web", updated: "10:03", state: "answered", decision: "reproduce the bug, then open pull request #483" },
  { id: "b2", source: "slack", title: "Refund policy question from a customer who paid twice for the annual plan", place: "#support", updated: "09:48", state: "needs-reply", decision: "wait for a person: refunds need approval" },
  { id: "b3", source: "github", title: "PR #479 Add retry to the payment webhook", place: "acme/api", updated: "09:20", state: "in-review", decision: "review the pull request" },
  { id: "b4", source: "slack", title: "Deploy failed on staging", place: "#eng", updated: "08:55", state: "reproducing", decision: "reproduce on a fresh sandbox" },
  { id: "b5", source: "slack", title: "Lunch order for Friday", place: "#random", updated: "08:30", state: "silent", decision: "stay silent: not about the code" },
  { id: "b6", source: "github", title: "#468 Typo on the pricing page", place: "acme/web", updated: "Yesterday", state: "closed", decision: "open pull request #477" },
  { id: "b7", source: "github", title: "#466 Dark mode for the docs", place: "acme/docs", updated: "Mon", state: "needs-reply", decision: "ask the author which pages first" },
]
export const BOARD_MESSAGES: readonly ThreadMessage[] = [
  { id: "m1", author: "Maya Rossi", at: "10:02", text: "Totals show $19.00 instead of $19.99 when the cart has one item." },
  { id: "m2", author: "Eve", agent: true, at: "10:03", text: "Reproduced on the staging checkout: the price is rounded before the cents are added. I opened pull request #483 with a fix and a test." },
  { id: "m3", author: "Noah Bianchi", at: "10:11", text: "Thanks. Can we ship it before Friday's release?" },
]
