"use client"

import { useState } from "react"

import {
  KnowledgeGraph,
  KnowledgeNoteBody,
  type KnowledgeGraphEdge,
  type KnowledgeGraphNode,
} from "@eve-super-agent/ui/components/knowledge-graph"
import {
  completeWikilink,
  openWikilinkAt,
} from "@eve-super-agent/ui/components/knowledge-graph-model"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import { Caption, Demo, Section } from "../demo"

// The knowledge-graph component (US-22): a notebook's graph, the local graph beside a note, and a note's body with its
// [[wikilinks]]. Sample notes only.

const NODES: KnowledgeGraphNode[] = [
  { id: "refunds", label: "Refunds" },
  { id: "returns", label: "Returns" },
  { id: "shipping", label: "Shipping" },
  { id: "warranty", label: "Warranty", status: "stale" },
  { id: "pricing", label: "Pricing" },
  { id: "care", label: "Customer care" },
  { id: "parcels", label: "Lost parcels", status: "draft" },
  { id: "doc-policy", label: "Refund policy v4.md", kind: "document" },
  { id: "doc-terms", label: "Shipping terms.md", kind: "document" },
  { id: "tag-policy", label: "policy", kind: "tag" },
]

const EDGES: KnowledgeGraphEdge[] = [
  { source: "refunds", target: "returns" },
  { source: "refunds", target: "care" },
  { source: "refunds", target: "pricing" },
  { source: "refunds", target: "shipping" },
  { source: "returns", target: "parcels" },
  { source: "shipping", target: "parcels" },
  { source: "care", target: "warranty" },
  { source: "refunds", target: "doc-policy", kind: "source" },
  { source: "shipping", target: "doc-terms", kind: "source" },
  { source: "refunds", target: "tag-policy", kind: "tag" },
  { source: "warranty", target: "tag-policy", kind: "tag" },
]

// A larger notebook, to see density, hubs and loose pages: five areas around a hub each, a few links across, sources,
// tags and three pages nothing links to.
const AREAS: [string, ...string[]][] = [
  [
    "Customer care",
    "Refunds",
    "Returns",
    "Lost parcels",
    "Warranty claims",
    "Escalations",
    "Response times",
    "Chat macros",
    "Complaints",
    "Damaged items",
  ],
  [
    "Pricing",
    "Discounts",
    "Enterprise plan",
    "Quotes",
    "Renewals",
    "Partner program",
    "Sales playbook",
  ],
  [
    "Roadmap",
    "Release notes",
    "Feature flags",
    "Beta program",
    "Mobile app",
    "Integrations",
    "API limits",
  ],
  [
    "Onboarding checklist",
    "Holidays",
    "Expenses",
    "Remote work",
    "Equipment",
    "Code of conduct",
  ],
  [
    "Shipping",
    "Carriers",
    "Warehouses",
    "Customs",
    "Packaging",
    "Delivery times",
  ],
]
const ACROSS: [string, string][] = [
  ["Refunds", "Pricing"],
  ["Returns", "Shipping"],
  ["Lost parcels", "Carriers"],
  ["Damaged items", "Packaging"],
  ["Onboarding checklist", "Customer care"],
  ["Release notes", "Customer care"],
  ["Integrations", "API limits"],
  ["Enterprise plan", "API limits"],
  ["Refunds", "Returns"],
  ["Escalations", "Response times"],
  ["Discounts", "Renewals"],
  ["Delivery times", "Response times"],
  ["Equipment", "Expenses"],
]
const SOURCES: [string, string][] = [
  ["Refund policy v4.md", "Refunds"],
  ["Shipping terms.md", "Shipping"],
  ["Carrier contract.pdf", "Carriers"],
  ["Handbook 2027.pdf", "Onboarding checklist"],
  ["Price list 2027.xlsx", "Pricing"],
  ["API reference.md", "API limits"],
]
const TAGS: [string, string[]][] = [
  ["policy", ["Refunds", "Returns", "Warranty claims", "Code of conduct"]],
  ["sales", ["Pricing", "Quotes", "Renewals"]],
  ["people", ["Holidays", "Remote work", "Expenses"]],
]
const LOOSE = ["Meeting notes 12 Dec", "Ideas backlog", "Glossary"]
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-")
const BIG_NODES: KnowledgeGraphNode[] = [
  ...AREAS.flat().map((title) => ({
    id: slug(title),
    label: title,
    status:
      title === "Warranty claims" || title === "Customs"
        ? ("stale" as const)
        : title === "Beta program" || title === "Remote work"
          ? ("draft" as const)
          : undefined,
  })),
  ...LOOSE.map((title) => ({ id: slug(title), label: title })),
  ...SOURCES.map(([title]) => ({
    id: slug(title),
    label: title,
    kind: "document" as const,
  })),
  ...TAGS.map(([tag]) => ({
    id: `tag-${tag}`,
    label: tag,
    kind: "tag" as const,
  })),
]
const BIG_EDGES: KnowledgeGraphEdge[] = [
  ...AREAS.flatMap(([hub, ...pages]) =>
    pages.map((page, i) => ({
      // Most pages link the hub; every third links the page before it instead, so an area is not a plain star.
      source: slug(page),
      target: slug(i % 3 === 2 ? pages[i - 1]! : hub),
    }))
  ),
  ...ACROSS.map(([a, b]) => ({ source: slug(a), target: slug(b) })),
  ...SOURCES.map(([doc, page]) => ({
    source: slug(page),
    target: slug(doc),
    kind: "source" as const,
  })),
  ...TAGS.flatMap(([tag, pages]) =>
    pages.map((page) => ({
      source: slug(page),
      target: `tag-${tag}`,
      kind: "tag" as const,
    }))
  ),
]

const NOTE = `Customers get a refund within **30 days** of payment.

Goods that come back follow [[Returns]]; for lost parcels see [[Lost parcels|the parcel page]].

- Card payments go back to the card
- Gift cards are refunded as credit, see [[Store credit]]`

const RESOLVED = new Set(["returns", "lost parcels"])

export function Knowledge() {
  const [selected, setSelected] = useState<string | null>("refunds")
  return (
    <Section
      id="knowledge"
      title="Knowledge parts"
      description="knowledge-graph: notes (circles), documents (squares) and tags (diamonds); a ring for a changed source or a draft"
    >
      <Demo title="Graph" items={["knowledge-graph"]} wide>
        <Caption>
          The whole notebook: click selects and lights its neighbours, double
          click or Enter opens; drag to pan, wheel to zoom
        </Caption>
        <div className="h-80">
          <KnowledgeGraph
            nodes={NODES}
            edges={EDGES}
            selectedId={selected}
            onSelect={setSelected}
            onDeselect={() => setSelected(null)}
            aria-label="Graph of 7 notes, 2 documents and 1 tag"
          />
        </div>
      </Demo>
      <Demo title="A larger notebook" items={["knowledge-graph"]} wide>
        <Caption>
          Hubs named first, the rest as you zoom in; three pages nothing links
          to wait on the ring outside; arrow keys move between nodes
        </Caption>
        <BigGraph />
      </Demo>
      <Demo title="Local graph and a search" items={["knowledge-graph"]}>
        <Caption>Two steps around Returns, still; a search for ship</Caption>
        <KnowledgeGraph
          nodes={NODES}
          edges={EDGES}
          focusId="returns"
          depth={2}
          query="ship"
          variant="local"
          aria-label="Notes around Returns"
        />
      </Demo>
      <Demo title="Note body" items={["knowledge-graph"]}>
        <Caption>
          Wikilinks to notes that exist are links; Store credit is not written
          yet
        </Caption>
        <KnowledgeNoteBody
          source={NOTE}
          resolve={(title) =>
            RESOLVED.has(title.toLowerCase())
              ? { href: `#${title.toLowerCase()}` }
              : null
          }
        />
      </Demo>
      <Demo title="Wikilink completion" items={["knowledge-graph-model"]}>
        <WikilinkDemo />
      </Demo>
    </Section>
  )
}

function BigGraph() {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <div className="h-[30rem]">
      <KnowledgeGraph
        nodes={BIG_NODES}
        edges={BIG_EDGES}
        selectedId={selected}
        onSelect={setSelected}
        onDeselect={() => setSelected(null)}
        aria-label={`Graph of ${BIG_NODES.length} notes, documents and tags`}
      />
    </div>
  )
}

// openWikilinkAt finds the [[ being typed at the caret; Tab completes it to the first title that matches.
function WikilinkDemo() {
  const [text, setText] = useState("Late parcels follow [[Ship")
  const [caret, setCaret] = useState(text.length)
  const open = openWikilinkAt(text, caret)
  const match = open
    ? NODES.find((n) =>
        n.label.toLowerCase().startsWith(open.query.toLowerCase())
      )
    : undefined
  return (
    <div className="grid gap-2">
      <Textarea
        aria-label="Note text"
        rows={3}
        value={text}
        onValueChange={setText}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={(event) => {
          if (event.key !== "Tab" || !match) return
          const done = completeWikilink(text, caret, match.label)
          if (!done) return
          event.preventDefault()
          setText(done.text)
          setCaret(done.caret)
        }}
      />
      <Caption>
        {match
          ? `Tab links ${match.label}`
          : "Type [[ and the start of a note's title"}
      </Caption>
    </div>
  )
}
