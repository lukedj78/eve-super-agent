"use client"

// The registry's example for knowledge-graph (M-30): a small notebook, the full graph beside the chosen note's local
// graph and body. Sample notes only. Imports use this package's paths; scripts/registry.mjs rewrites them to the
// paths of an installed item.
import { useMemo, useState } from "react"

import {
  KnowledgeGraph,
  KnowledgeNoteBody,
  type KnowledgeGraphEdge,
  type KnowledgeGraphNode,
} from "@eve-super-agent/ui/components/knowledge-graph"
import { Card, CardContent } from "@eve-super-agent/ui/components/card"

const NOTES: Record<string, string> = {
  refunds:
    "# Refunds\n\nA refund follows a [[Returns]] check. Damaged parcels go to [[Lost parcels]]; prices come from [[Pricing]].",
  returns:
    "# Returns\n\nThirty days from delivery. Anything older goes to [[Customer care]].",
  pricing:
    "# Pricing\n\nList prices, discounts and [[Refunds]] on discounted orders.",
  care: "# Customer care\n\nWho answers what, and when a [[Warranty]] claim applies.",
  parcels:
    "# Lost parcels\n\nOpen a claim with the carrier after five working days.",
  warranty:
    "# Warranty\n\nTwo years in the EU. The terms changed: see [[Refund policy]].",
}

const NODES: KnowledgeGraphNode[] = [
  { id: "refunds", label: "Refunds" },
  { id: "returns", label: "Returns" },
  { id: "pricing", label: "Pricing" },
  { id: "care", label: "Customer care" },
  { id: "parcels", label: "Lost parcels", status: "draft" },
  { id: "warranty", label: "Warranty", status: "stale" },
  { id: "policy", label: "Refund policy v4.md", kind: "document" },
  { id: "tag", label: "policy", kind: "tag" },
]

const EDGES: KnowledgeGraphEdge[] = [
  { source: "refunds", target: "returns" },
  { source: "refunds", target: "parcels" },
  { source: "refunds", target: "pricing" },
  { source: "returns", target: "care" },
  { source: "care", target: "warranty" },
  { source: "refunds", target: "policy", kind: "source" },
  { source: "refunds", target: "tag", kind: "tag" },
  { source: "warranty", target: "tag", kind: "tag" },
]

export default function KnowledgeGraphDemo() {
  const [selected, setSelected] = useState<string | null>("refunds")
  const byTitle = useMemo(
    () => new Map(NODES.map((node) => [node.label.toLowerCase(), node.id])),
    []
  )
  const note = selected ? NOTES[selected] : undefined

  return (
    <div className="grid w-full gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card size="sm">
        <CardContent>
          <KnowledgeGraph
            aria-label={`Graph of ${NODES.length} notes`}
            className="h-[420px]"
            nodes={NODES}
            edges={EDGES}
            selectedId={selected}
            onSelect={setSelected}
            onDeselect={() => setSelected(null)}
          />
        </CardContent>
      </Card>
      <div className="flex min-w-0 flex-col gap-4">
        {selected ? (
          <Card size="sm">
            <CardContent>
              <KnowledgeGraph
                aria-label="Notes linked to this one"
                className="h-[180px]"
                variant="local"
                focusId={selected}
                nodes={NODES}
                edges={EDGES}
                selectedId={selected}
                onSelect={setSelected}
              />
            </CardContent>
          </Card>
        ) : null}
        {note ? (
          <KnowledgeNoteBody
            source={note}
            resolve={(title) => {
              const id = byTitle.get(title.toLowerCase())
              return id && NOTES[id] ? { href: `#${id}` } : null
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
