import type {
  KnowledgeDocument,
  KnowledgeFolder,
} from "@/components/screens/knowledge/knowledge-parts"
import type { AccessView } from "@/components/screens/knowledge/n4-access"
import type { DocumentVersion } from "@/components/screens/knowledge/n3-document"
import type { AskPassage } from "@/components/screens/knowledge/n6-ask"
import type { KnowledgeSettingsValues } from "@/components/screens/knowledge/n9-settings"
import type { WikiPageDetail } from "@/components/screens/knowledge/n11-page"
import type {
  WikiGraph,
  WikiPageItem,
  WikiProposalItem,
} from "@/components/screens/knowledge/wiki-parts"

// Sample data for the boards of area N (knowledge). Names and companies are invented.

export const FOLDERS: readonly KnowledgeFolder[] = [
  { id: "f1", name: "Policies", count: 12, visibility: "workspace" },
  { id: "f2", name: "Product", count: 31, visibility: "workspace" },
  { id: "f3", name: "Sales", count: 18, visibility: "restricted" },
  { id: "f4", name: "Support", count: 24, visibility: "workspace" },
]

export const DOCUMENTS: readonly KnowledgeDocument[] = [
  { id: "d1", title: "Refund policy v4", kind: "file", folder: "Policies", tags: ["refunds", "policy"], visibility: "workspace", status: "ready", updated: "Today, 09:12", indexed: "Today, 09:12", passages: 48 },
  { id: "d2", title: "Shipping terms", kind: "file", folder: "Policies", tags: ["shipping"], visibility: "workspace", status: "indexing", updated: "Today, 09:41" },
  { id: "d3", title: "Returns FAQ", kind: "text", folder: "Support", tags: ["refunds", "support"], visibility: "workspace", status: "ready", updated: "Yesterday", indexed: "Yesterday", passages: 12 },
  { id: "d4", title: "Price list 2027", kind: "file", folder: "Sales", tags: ["pricing"], visibility: "restricted", status: "failed", failure: "empty", updated: "Mon" },
  { id: "d5", title: "Warranty", kind: "link", folder: "Policies", tags: ["policy"], visibility: "workspace", status: "queued", updated: "Mon" },
]

export const DOCUMENT_TAGS = ["policy", "pricing", "refunds", "shipping", "support"]

export const DOCUMENT_TEXT = `# Refund policy

Customers may ask for a refund within 30 days of payment. Refunds go back to the original payment method within 5 working days.

## Exceptions

- Gift cards and custom orders cannot be refunded.
- A damaged item is replaced first, refunded if no replacement is in stock.

## How to ask

Write to support with the order number. The team answers within one working day.`

export const VERSIONS: readonly DocumentVersion[] = [
  { version: 4, byline: "Today, 09:12, Maya Rossi" },
  { version: 3, byline: "Dec 2, Noah Bianchi" },
  { version: 2, byline: "Nov 14, Maya Rossi" },
]

export const DOCUMENT_PAGES = [
  { slug: "refunds", title: "Refunds" },
  { slug: "customer-emails", title: "Customer emails" },
]

export const ACCESS: AccessView = {
  visibility: "restricted",
  granted: ["u2"],
  people: [
    { id: "u2", name: "Noah Bianchi", email: "noah@example.com" },
    { id: "u3", name: "Sara Conti", email: "sara@example.com" },
    { id: "u4", name: "Luca Ferri", email: "luca.f@example.com" },
  ],
}

export const QUESTION = "How long do customers have to ask for a refund?"

export const PASSAGES: readonly AskPassage[] = [
  { id: "p1", documentId: "d1", documentTitle: "Refund policy v4", version: 4, content: "Customers may ask for a refund within 30 days of payment. Refunds go back to the original payment method within 5 working days.", matchedBy: ["keyword", "meaning"] },
  { id: "p2", documentId: "d3", documentTitle: "Returns FAQ", version: 1, content: "How do I return an item? Open your order, choose Return, print the label. Returns are free within 30 days. The refund follows the refund policy.", matchedBy: ["keyword"] },
  { id: "p3", documentId: "d1", documentTitle: "Refund policy v4", version: 4, content: "Gift cards and custom orders cannot be refunded. A damaged item is replaced first, refunded if no replacement is in stock.", matchedBy: ["meaning"] },
]

export const SETTINGS: KnowledgeSettingsValues = {
  chunkSize: 1200,
  chunkOverlap: 150,
  keepVersions: 20,
  sources: [],
}

export const LOAD_ERROR = { digest: "b41c07de" }

// The wiki (N7, N8, N10, N11).

export const WIKI_PAGES: readonly WikiPageItem[] = [
  { id: "p1", slug: "refunds", title: "Refunds", status: "published", tags: ["policies"], visibility: "workspace", stale: true, pending: 2, byAgent: false, updated: "Today, 09:20" },
  { id: "p2", slug: "returns", title: "Returns", status: "published", tags: ["policies", "support"], visibility: "workspace", stale: false, pending: 0, byAgent: true, updated: "Yesterday" },
  { id: "p3", slug: "shipping", title: "Shipping", status: "published", tags: ["policies"], visibility: "workspace", stale: false, pending: 0, byAgent: false, updated: "Mon" },
  { id: "p4", slug: "customer-care", title: "Customer care", status: "published", tags: ["support"], visibility: "workspace", stale: false, pending: 0, byAgent: false, updated: "Mon" },
  { id: "p5", slug: "pricing", title: "Pricing", status: "published", tags: ["sales"], visibility: "restricted", stale: false, pending: 0, byAgent: false, updated: "12 Dec" },
  { id: "p6", slug: "onboarding-checklist", title: "Onboarding checklist", status: "draft", tags: [], visibility: "workspace", stale: false, pending: 0, byAgent: false, updated: "Today, 08:02" },
]

export const WIKI_NEW_PAGES: readonly WikiProposalItem[] = [
  { id: "q1", kind: "new_page", title: "Warranty claims", body: "", reason: "Written from Warranty, which no page covers yet.", created: "Today, 09:31" },
]

const REFUNDS_BODY = `Customers can ask for a refund within **30 days** of payment. The money goes back to the original payment method within 5 working days.

## What cannot be refunded

- Gift cards
- Custom orders

A damaged item is replaced first, see [[Warranty claims]]. Returns follow [[Returns]].`

export const WIKI_EDIT: WikiProposalItem = {
  id: "q2",
  kind: "edit",
  title: "Refunds",
  body: REFUNDS_BODY.replace("- Custom orders", "- Custom orders\n- Items bought on sale"),
  reason: "Refund policy now excludes items bought on sale.",
  created: "Today, 09:31",
}

export const WIKI_PAGE: WikiPageDetail = {
  ...WIKI_PAGES[0]!,
  body: REFUNDS_BODY,
  currentVersion: 3,
  links: [
    { title: "Warranty claims", slug: null },
    { title: "Returns", slug: "returns" },
  ],
  backlinks: [
    { slug: "returns", title: "Returns", context: "…the label. Once the parcel is back the refund follows Refunds. Questions go to Customer care." },
  ],
  mentions: [
    { id: "p5", slug: "pricing", title: "Pricing", context: "…seats, Enterprise on request. Discounts never apply to refunds." },
  ],
  sources: [{ documentId: "d1", title: "Refund policy v4", version: 3, currentVersion: 4 }],
  versions: [
    { version: 3, byline: "Today, 09:20, Maya Rossi", byAgent: false },
    { version: 2, byline: "Yesterday, Eve", byAgent: true },
    { version: 1, byline: "Mon, Maya Rossi", byAgent: false },
  ],
  proposals: [
    WIKI_EDIT,
    { id: "q3", kind: "link", title: "Pricing", phrase: "original payment method", reason: "Pricing explains the payment methods.", created: "Today, 09:32" },
  ],
}

export const WIKI_GRAPH: WikiGraph = {
  nodes: [
    ...WIKI_PAGES.map((p) => ({ id: p.id, label: p.title, kind: "note" as const, status: p.stale ? ("stale" as const) : p.status === "draft" ? ("draft" as const) : undefined })),
    { id: "d1", label: "Refund policy v4", kind: "document" },
    { id: "d2", label: "Shipping terms", kind: "document" },
    { id: "d3", label: "Returns FAQ", kind: "document" },
    { id: "t1", label: "policies", kind: "tag" },
    { id: "t2", label: "support", kind: "tag" },
  ],
  edges: [
    { source: "p1", target: "p2" },
    { source: "p2", target: "p1" },
    { source: "p2", target: "p4" },
    { source: "p4", target: "p2" },
    { source: "p4", target: "p3" },
    { source: "p6", target: "p4" },
    { source: "p6", target: "p5" },
    { source: "p1", target: "d1", kind: "source" },
    { source: "p3", target: "d2", kind: "source" },
    { source: "p2", target: "d3", kind: "source" },
    { source: "p1", target: "t1", kind: "tag" },
    { source: "p2", target: "t1", kind: "tag" },
    { source: "p3", target: "t1", kind: "tag" },
    { source: "p4", target: "t2", kind: "tag" },
  ],
}

export const WIKI_LOCAL_GRAPH: WikiGraph = {
  nodes: WIKI_GRAPH.nodes.filter((n) => ["p1", "p2", "d1"].includes(n.id)),
  edges: WIKI_GRAPH.edges.filter(
    (e) => (e.source === "p1" || e.target === "p1") && e.kind !== "tag"
  ),
}
