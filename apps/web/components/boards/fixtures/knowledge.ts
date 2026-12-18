import type {
  KnowledgeDocument,
  KnowledgeFolder,
} from "@/components/screens/knowledge/knowledge-parts"
import type { AccessView } from "@/components/screens/knowledge/n4-access"
import type { DocumentVersion } from "@/components/screens/knowledge/n3-document"
import type { AskPassage } from "@/components/screens/knowledge/n6-ask"
import type { KnowledgeSettingsValues } from "@/components/screens/knowledge/n9-settings"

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
