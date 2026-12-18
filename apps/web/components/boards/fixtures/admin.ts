import type { Module } from "@/components/screens/admin/h2-capabilities"
import type { Provider, Routing } from "@/components/screens/admin/h3-providers"
import type {
  ApprovalDefaults,
  ApprovalRule,
} from "@/components/screens/admin/h4-approvals"
import type { AuditEvent } from "@/components/screens/admin/h5-audit"
import type { Channel } from "@/components/screens/admin/h7-channels"
import type {
  ListedPerson,
  PlaceAccess,
  RoleAccess,
} from "@/components/screens/admin/h8-access"
import type { Delivery, Webhook } from "@/components/screens/admin/h9-webhooks"
import type {
  RunbookDefaults,
  WatchedChannel,
} from "@/components/screens/admin/h10-watch"
import type { EvalResult, EvalRun } from "@/components/screens/admin/h11-evals"
import type {
  DataRole,
  DataSource,
} from "@/components/screens/admin/h12-data-roles"

// Sample data for the boards of area H (admin). People and companies are invented; the workspace is Acme Studio.
// Model providers and channels are the products Eve connects to, named as the inventory names them.

export const LOAD_ERROR = { digest: "a3c91f07" }

// H2
export const MODULES: readonly Module[] = [
  { id: "chat", state: "always", uses: 1284 },
  { id: "knowledge", state: "always", uses: 342 },
  { id: "browser", state: "on", uses: 57 },
  { id: "code", state: "on", uses: 96 },
  { id: "watches", state: "on", uses: 23 },
  { id: "analyst", state: "off" },
  { id: "support", state: "off", needs: "slack" },
  { id: "voice", state: "on", uses: 12 },
]

// H3
export const PROVIDERS: readonly Provider[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    key: "saved",
    savedBy: "Maya Rossi",
    savedOn: "3 Dec",
    status: "working",
    usedFor: ["chat", "knowledge", "code"],
    lastCheck: "2 min ago",
  },
  {
    id: "openai",
    name: "OpenAI",
    key: "saved",
    savedBy: "Noah Bianchi",
    savedOn: "28 Nov",
    status: "working",
    usedFor: ["browser", "voice"],
    lastCheck: "2 min ago",
  },
  {
    id: "google",
    name: "Google",
    key: "saved",
    savedBy: "Maya Rossi",
    savedOn: "12 Nov",
    status: "working",
    usedFor: ["analyst"],
    lastCheck: "1 h ago",
  },
  {
    id: "gateway",
    name: "Local gateway on the studio server",
    key: "saved",
    savedBy: "Luca Ferri",
    savedOn: "9 Dec",
    status: "working",
    usedFor: ["watches"],
    lastCheck: "1 h ago",
  },
  {
    id: "mistral",
    name: "Mistral",
    key: "missing",
    status: "missing",
    usedFor: [],
  },
]
export const PROVIDERS_REJECTED: readonly Provider[] = PROVIDERS.map((p) =>
  p.id === "gateway" ? { ...p, status: "rejected", lastCheck: "4 min ago" } : p
)
export const PROVIDERS_CHECKING: readonly Provider[] = PROVIDERS.map((p) =>
  p.id === "gateway"
    ? {
        ...p,
        status: "checking",
        savedBy: "Maya Rossi",
        savedOn: "today",
        lastCheck: "now",
      }
    : p
)
export const ROUTING: readonly Routing[] = [
  { job: "chat", provider: "anthropic" },
  { job: "browser", provider: "openai" },
  { job: "code", provider: "anthropic" },
  { job: "fallback", provider: "anthropic" },
]

// H4
export const APPROVAL_DEFAULTS: ApprovalDefaults = {
  newTools: "ask",
  expiry: "24h",
  answeredBy: "requester",
}
export const APPROVAL_RULES: readonly ApprovalRule[] = [
  { action: "send", rule: "ask", asked: 34 },
  { action: "post", rule: "auto", asked: 112 },
  { action: "pr", rule: "ask", asked: 9 },
  { action: "merge", rule: "owner", asked: 3 },
  { action: "spend", rule: "owner", asked: 2 },
  { action: "browser", rule: "ask", asked: 17 },
  { action: "delete", rule: "block", asked: 1 },
  { action: "read", rule: "auto", asked: 860 },
]
export const APPROVAL_RULES_SAVED: readonly ApprovalRule[] = APPROVAL_RULES.map(
  (r) => (r.action === "send" ? { ...r, rule: "owner" } : r)
)

// H5
export const AUDIT: readonly AuditEvent[] = [
  {
    id: "a1",
    when: "10:42",
    who: { name: "Eve", agent: true },
    onBehalfOf: "Maya Rossi",
    change: "Merged the branch fix/billing-copy into main",
    where: "GitHub · acme/web",
    undo: "available",
  },
  {
    id: "a2",
    when: "10:15",
    who: { name: "Noah Bianchi" },
    change: "Turned off the Data analyst module",
    where: "Capabilities",
    undo: "available",
  },
  {
    id: "a3",
    when: "09:58",
    who: { name: "Eve", agent: true },
    onBehalfOf: "Noah Bianchi",
    change:
      "Created the task “Renewals sweep for the northern region customers before the end of the quarter”",
    where: "Tasks",
    undo: "available",
  },
  {
    id: "a4",
    when: "09:31",
    who: { name: "Eve", agent: true },
    onBehalfOf: "Sara Conti",
    change: "Sent the weekly digest to 14 people",
    where: "Email",
    undo: "never",
  },
  {
    id: "a5",
    when: "Yesterday",
    who: { name: "Maya Rossi" },
    change: "Changed who answers approvals to the person who asked",
    where: "Approval policy",
    undo: "available",
  },
  {
    id: "a6",
    when: "Yesterday",
    who: { name: "Eve", agent: true },
    onBehalfOf: "Luca Ferri",
    change: "Saved a memory: “Client Lumen Bakery prefers calls on Tuesdays”",
    where: "Memory",
    undo: "available",
  },
  {
    id: "a7",
    when: "15 Dec",
    who: { name: "Luca Ferri" },
    change: "Replaced the key of the local gateway",
    where: "Model providers",
    undo: "never",
  },
]
export const AUDIT_UNDONE: readonly AuditEvent[] = AUDIT.map((e) =>
  e.id === "a1" ? { ...e, undo: "undone" } : e
)

// H6
export const WORKSPACE = "Acme Studio"

// H7
export const CHANNELS: readonly Channel[] = [
  {
    kind: "slack",
    status: "connected",
    detail: "#acme-ops, #support-escalations and 6 more",
  },
  {
    kind: "discord",
    status: "connected",
    detail: "Acme community · 3 channels",
  },
  { kind: "email", status: "connected", detail: "eve@acme.example" },
  { kind: "imessage", status: "setup" },
  {
    kind: "github",
    status: "connected",
    detail: "acme/web, acme/api, acme/infrastructure-and-deploy-scripts",
  },
  { kind: "linear", status: "connected", detail: "Acme Studio · 4 teams" },
  { kind: "webhook", status: "connected", detail: "3 endpoints" },
]
export const CHANNELS_EXPIRED: readonly Channel[] = CHANNELS.map((c) =>
  c.kind === "linear" ? { ...c, status: "expired" } : c
)
export const CHANNELS_CONNECTING: readonly Channel[] = CHANNELS.map((c) =>
  c.kind === "imessage"
    ? { ...c, status: "connecting", detail: "+1 555 0142" }
    : c
)

// H8
export const ROLE_ACCESS: readonly RoleAccess[] = [
  { role: "owner", people: 2, level: "approve" },
  { role: "member", people: 9, level: "approve" },
  { role: "collaborator", people: 4, level: "ask" },
  { role: "guest", people: 6, level: "none" },
]
export const PLACE_ACCESS: readonly PlaceAccess[] = [
  { id: "p1", name: "#acme-ops", kind: "slack", members: 18, who: "members" },
  {
    id: "p2",
    name: "#support-escalations",
    kind: "slack",
    members: 7,
    who: "everyone",
  },
  {
    id: "p3",
    name: "Acme community",
    kind: "discord",
    members: 412,
    who: "nobody",
  },
  { id: "p4", name: "acme/web", kind: "github", members: 11, who: "members" },
]
export const LISTED_PEOPLE: readonly ListedPerson[] = [
  {
    id: "l1",
    name: "Priya Nair",
    role: "collaborator",
    where: "#acme-ops only",
    level: "ask",
  },
  {
    id: "l2",
    name: "Tomás Ortega",
    role: "collaborator",
    where: "acme/web pull requests",
    level: "approve",
  },
  {
    id: "l3",
    name: "Helen Okafor",
    role: "guest",
    where: "#support-escalations",
    level: "ask",
  },
]

// H9
export const WEBHOOKS: readonly Webhook[] = [
  {
    id: "w1",
    name: "Deploys",
    path: "/hooks/deploys",
    tokenEnd: "a41c",
    starts: "Checks the deploy and posts in #acme-ops",
    lastDelivery: "3 min ago",
    state: "active",
  },
  {
    id: "w2",
    name: "Billing events",
    path: "/hooks/billing",
    tokenEnd: "7be2",
    starts: "Opens a task for a failed payment",
    lastDelivery: "Yesterday",
    state: "active",
  },
  {
    id: "w3",
    name: "Uptime monitor",
    path: "/hooks/uptime",
    tokenEnd: "c90d",
    starts: "Opens an incident thread and starts the runbook",
    lastDelivery: "2 h ago",
    state: "failing",
  },
  {
    id: "w4",
    name: "Website contact form",
    path: "/hooks/forms",
    tokenEnd: "02d9",
    starts: "Drafts a reply for the sales inbox",
    state: "paused",
  },
]
export const DELIVERIES: readonly Delivery[] = [
  {
    id: "d1",
    when: "10:51",
    endpoint: "Deploys",
    result: "delivered",
    note: "Deploy of acme/web to staging finished",
  },
  {
    id: "d2",
    when: "10:12",
    endpoint: "Uptime monitor",
    result: "rejected",
    note: "The token did not match: nothing was started",
  },
  {
    id: "d3",
    when: "09:40",
    endpoint: "Deploys",
    result: "delivered",
    note: "Deploy of acme/api to production finished",
  },
  {
    id: "d4",
    when: "Yesterday",
    endpoint: "Billing events",
    result: "delivered",
    note: "Payment failed for Lumen Bakery",
  },
  {
    id: "d5",
    when: "Yesterday",
    endpoint: "Billing events",
    result: "ignored",
    note: "Test event: nothing to do",
  },
]
export const NEW_TOKEN = {
  endpoint: "Uptime monitor",
  token: "whk_7Hq2mV9xLp4RbT1sNc8EwKa3Zy6Ud0Fg",
  url: "https://eve.acme.example/api/hooks/kX3m9QaZp2Lw",
}

// H10
export const WATCHED: readonly WatchedChannel[] = [
  {
    id: "c1",
    name: "#acme-ops",
    purpose: "Alerts and deploys",
    alerts: 12,
    mode: "draft",
  },
  {
    id: "c2",
    name: "#support-escalations",
    purpose: "Customer issues",
    alerts: 5,
    mode: "watch",
  },
  {
    id: "c3",
    name: "#payments-alerts",
    purpose: "Failed payments and refunds",
    alerts: 3,
    mode: "reply",
  },
  {
    id: "c4",
    name: "#infra-monitoring-europe-west-and-staging-clusters",
    purpose: "Uptime and latency",
    alerts: 27,
    mode: "watch",
  },
  { id: "c5", name: "#random", purpose: "Social", alerts: 0, mode: "off" },
]
export const RUNBOOK: RunbookDefaults = {
  onAlert: "investigate",
  collect: ["logs", "deploys", "metrics", "incidents"],
  quietFrom: "22:00",
  quietTo: "07:00",
  closeOnResolve: true,
}

// H11
export const EVAL_RUN: EvalRun = {
  when: "17 Dec, 08:00",
  cases: 760,
  passRate: 89,
  change: 2,
  failing: 84,
}
export const EVAL_RESULTS: readonly EvalResult[] = [
  { module: "chat", passRate: 96, change: 1, cases: 240, target: 95 },
  { module: "knowledge", passRate: 93, change: 0, cases: 120, target: 90 },
  { module: "browser", passRate: 84, change: -3, cases: 120, target: 90 },
  { module: "code", passRate: 92, change: 2, cases: 110, target: 90 },
  { module: "watches", passRate: 88, change: 4, cases: 60, target: 85 },
  { module: "analyst", passRate: 90, change: 0, cases: 50, target: 90 },
  { module: "support", passRate: 71, change: -6, cases: 40, target: 85 },
  { module: "voice", passRate: 86, change: 5, cases: 20, target: 85 },
]

// H12
export const DATA_SOURCES: readonly DataSource[] = [
  { id: "orders", name: "Orders" },
  { id: "billing", name: "Billing" },
  { id: "customers", name: "Customers" },
  { id: "docs", name: "Internal docs" },
]
export const DATA_ROLES: readonly DataRole[] = [
  {
    id: "r1",
    kind: "person",
    name: "Maya Rossi",
    role: "Owner",
    access: {
      orders: "read",
      billing: "read",
      customers: "read",
      docs: "read",
    },
  },
  {
    id: "r2",
    kind: "person",
    name: "Noah Bianchi",
    role: "Operations",
    access: {
      orders: "read",
      billing: "none",
      customers: "read",
      docs: "read",
    },
  },
  {
    id: "r3",
    kind: "person",
    name: "Sara Conti",
    role: "Finance",
    access: {
      orders: "read",
      billing: "read",
      customers: "none",
      docs: "read",
    },
  },
  {
    id: "r4",
    kind: "person",
    name: "Luca Ferri",
    role: "Support lead",
    access: { orders: "read", billing: "own", customers: "read", docs: "read" },
  },
  {
    id: "r5",
    kind: "person",
    name: "Priya Nair",
    role: "Collaborator, northern region account management",
    access: { orders: "own", billing: "none", customers: "own", docs: "none" },
  },
  {
    id: "r6",
    kind: "person",
    name: "Tomás Ortega",
    role: "Contractor",
    access: {
      orders: "none",
      billing: "none",
      customers: "none",
      docs: "read",
    },
  },
  {
    id: "r7",
    kind: "channel",
    name: "#support-escalations",
    role: "Support",
    access: {
      orders: "read",
      billing: "none",
      customers: "read",
      docs: "read",
    },
  },
  {
    id: "r8",
    kind: "channel",
    name: "#acme-ops",
    role: "Operations",
    access: {
      orders: "read",
      billing: "none",
      customers: "none",
      docs: "read",
    },
  },
  {
    id: "r9",
    kind: "channel",
    name: "Customer chat",
    role: "Customers",
    access: { orders: "own", billing: "own", customers: "none", docs: "none" },
  },
]
