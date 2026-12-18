import type { Integration, IntegrationTest } from "@/components/screens/settings/g2-integrations"
import type { AgentContext, ContextUses } from "@/components/screens/settings/g3-agent-context"
import type { SetupFacts, SetupStep } from "@/components/screens/settings/g5-setup"
import type { AgentNumber } from "@/components/screens/settings/g6-agent-number"
import type { LoginRequest } from "@/components/screens/settings/g7-login-approval"
import type {
  BrowserIdentity,
  BrowserRules,
  BrowserWallet,
} from "@/components/screens/settings/g8-browser"
import type { VaultItems } from "@/components/screens/settings/g9-vault"

// Sample data for the boards of area G (settings). People, companies and sites are invented; domains are example ones,
// phone numbers are in the fictional 555-01xx range. No full card number and no password appears anywhere.

export const LOAD_ERROR = { digest: "c41d07be" }

// G2 · Integrations
export const INTEGRATIONS: readonly Integration[] = [
  { id: "gmail", service: "gmail", group: "google", status: "connected", account: "maya.rossi@acme-studio-operations.example", checked: "Checked today at 09:12" },
  { id: "calendar", service: "calendar", group: "google", status: "connected", account: "Maya Rossi · primary calendar", checked: "Checked today at 09:12" },
  { id: "contacts", service: "contacts", group: "google", status: "connected", account: "maya@acme.example", checked: "Checked yesterday", readOnly: true },
  { id: "github", service: "github", group: "work", status: "connected", account: "acme-studio", checked: "Checked today at 08:40" },
  { id: "slack", service: "slack", group: "work", status: "connected", account: "Acme Studio", checked: "Checked today at 09:05" },
  { id: "linear", service: "linear", group: "work", status: "connected", account: "Acme Studio · Design team", checked: "Checked Dec 15" },
  { id: "notion", service: "notion", group: "work", status: "available" },
]

export const INTEGRATIONS_NONE: readonly Integration[] = INTEGRATIONS.map((item) => ({
  id: item.id,
  service: item.service,
  group: item.group,
  status: "available",
}))

export const INTEGRATIONS_ATTENTION: readonly Integration[] = INTEGRATIONS.map((item) =>
  item.id === "linear" ? { ...item, status: "attention", checked: "Last worked Dec 15" } : item,
)

export const TEST_PASSED: IntegrationTest = {
  id: "gmail",
  outcome: "passed",
  detail: "Eve read your 3 newest messages and the 2 drafts waiting for you.",
}

export const TEST_FAILED: IntegrationTest = {
  id: "linear",
  outcome: "failed",
  detail: "Linear no longer accepts Eve's access, probably because it was removed in Linear's settings. Reconnect to restore issue sync.",
}

// G3 · Agent context
export const CONTEXT: AgentContext = {
  agentName: "Eve",
  yourName: "Maya Rossi",
  about: "Founder of Acme Studio, a design studio of twelve people. I like short answers in plain language, with the decision first.",
  email: "maya@acme.example",
  phone: "+1 (202) 555-0147",
  address: "12 Example Street, Apartment 4, Sample City 00000",
  birthday: "14/03/1988",
}

export const CONTEXT_BLANK: AgentContext = {
  agentName: "",
  yourName: "",
  about: "",
  email: "maya@acme.example",
  phone: "",
  address: "",
  birthday: "",
}

export const CONTEXT_USES: ContextUses = { address: true, birthday: false, learn: true }

// G5 · Setup
export const SETUP_FACTS: SetupFacts = {
  workspace: "Acme Studio",
  region: "Europe (Frankfurt)",
  admins: "Maya Rossi, Noah Bianchi",
  lastCheck: "10:42",
}

export const SETUP_SUGGESTION = "Summarise yesterday's #design channel and post the three open questions to me"

export const SETUP_STEPS: readonly SetupStep[] = [
  { id: "protect", status: "passed", target: "eve.acme.example" },
  { id: "hosting", status: "passed", target: "acme-studio-eve" },
  { id: "github", status: "checking", target: "acme-studio/website" },
  { id: "slack", status: "waiting", target: "Acme Studio" },
  { id: "first-task", status: "waiting" },
]

export const SETUP_FAILED: readonly SetupStep[] = [
  { id: "protect", status: "passed", target: "eve.acme.example" },
  { id: "hosting", status: "passed", target: "acme-studio-eve" },
  { id: "github", status: "passed", target: "acme-studio/website" },
  { id: "slack", status: "failed", target: "Acme Studio" },
  { id: "first-task", status: "waiting" },
]

export const SETUP_DONE: readonly SetupStep[] = SETUP_FAILED.map((step) =>
  step.id === "slack" ? { ...step, status: "passed" } : step,
)

// G6 · Agent number
export const AGENT_NUMBER: AgentNumber = {
  number: "+1 (202) 555-0188",
  yourPhone: "+1 (202) 555-0147",
  phoneVerified: true,
  card: { name: "Eve", email: "eve@acme.example", organisation: "Acme Studio" },
  texts: true,
  calls: false,
}

// G7 · External login approval
export const LOGIN_REQUEST: LoginRequest = {
  site: "billing.northwind-supplies.example",
  account: "maya@acme.example",
  reason: "To download the November invoice for Acme Studio and add it to the expenses sheet you asked for.",
  vault: "Work vault",
  chat: "November invoices",
  requested: "Today at 10:41",
  expiresIn: "9 minutes",
}

// G8 · Browser
export const IDENTITIES: readonly BrowserIdentity[] = [
  { id: "i1", name: "Work account", site: "billing.northwind-supplies.example", login: "maya@acme.example", source: "manager", lastUsed: "Today", status: "signed-in" },
  { id: "i2", name: "Shopping", site: "shop.example", login: "m.rossi@acme.example", source: "vault", lastUsed: "Dec 14", status: "failed" },
  { id: "i3", name: "Team travel bookings for the spring offsite in Sample City", site: "trips.example", login: "travel@acme.example", source: "vault", lastUsed: "Dec 12", status: "signed-in" },
  { id: "i4", name: "Office supplies", site: "supplies.example", login: "office@acme.example", source: "manager", lastUsed: "Dec 9", status: "signed-in" },
  { id: "i5", name: "Domain registrar", site: "domains.example", login: "maya@acme.example", source: "manager", lastUsed: "Nov 30", status: "signed-out" },
  { id: "i6", name: "Stock photos", site: "photos.example", login: "studio@acme.example", source: "vault", lastUsed: "Nov 21", status: "signed-in" },
]

export const IDENTITIES_OK: readonly BrowserIdentity[] = IDENTITIES.map((identity) =>
  identity.status === "failed" ? { ...identity, status: "signed-in" } : identity,
)

export const WALLET: BrowserWallet = { brand: "Visa", last4: "4242", expires: "08/28", limit: "€400" }

export const BROWSER_RULES: BrowserRules = { askSignIn: true, limit: "400", keep: "7" }

export const PASSWORD_VAULT = "Work vault"

// G9 · Vault
export const VAULT: VaultItems = {
  logins: [
    { id: "l1", site: "billing.northwind-supplies.example", username: "maya@acme.example", lastUsed: "Today" },
    { id: "l2", site: "shop.example", username: "m.rossi@acme.example", lastUsed: "Dec 14" },
    { id: "l3", site: "trips.example", username: "travel@acme.example", lastUsed: "Dec 12" },
    { id: "l4", site: "supplies.example", username: "office@acme.example", lastUsed: "Dec 9" },
    { id: "l5", site: "photos.example", username: "studio@acme.example", lastUsed: "Nov 21" },
    { id: "l6", site: "events.example", username: "maya@acme.example", lastUsed: "Never" },
  ],
  cards: [
    { id: "c1", brand: "Visa", last4: "4242", holder: "Maya Rossi", expires: "08/28", primary: true },
    { id: "c2", brand: "Mastercard", last4: "0137", holder: "Acme Studio", expires: "02/27" },
  ],
  addresses: [
    { id: "a1", label: "Home", lines: "12 Example Street, Apartment 4, Sample City 00000" },
    { id: "a2", label: "Studio", lines: "Acme Studio, 3 Sample Square, Sample City 00010" },
    { id: "a3", label: "Parents", lines: "45 Placeholder Road, Testville 00200" },
  ],
  contacts: [
    { id: "p1", name: "Noah Bianchi", detail: "noah@acme.example · +1 (202) 555-0163" },
    { id: "p2", name: "Lea Conti", detail: "Emergency contact · +1 (202) 555-0129" },
    { id: "p3", name: "Studio accountant", detail: "accounts@ledger-partners.example" },
  ],
}

export const VAULT_EMPTY: VaultItems = { logins: [], cards: [], addresses: [], contacts: [] }

export const VAULT_CLOSES_IN = "14 minutes"
