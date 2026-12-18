// The graph's model, without a browser: node --test (Node 24 runs the TypeScript as it is).
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  drawnEdges,
  fitExtents,
  layoutGraph,
  placeLabels,
  segmentCrossesRect,
  type KnowledgeGraphNode,
} from "./knowledge-graph-model.ts"

test("a link both ways, and a link beside a source, is one line", () => {
  const lines = drawnEdges([
    { source: "a", target: "b" },
    { source: "b", target: "a" },
    { source: "a", target: "c", kind: "source" },
    { source: "c", target: "a" },
    { source: "d", target: "d" },
  ])
  assert.equal(lines.length, 2)
  assert.deepEqual(lines[0], {
    source: "a",
    target: "b",
    kind: "link",
    both: true,
  })
  assert.equal(lines[1]!.kind, "link")
})

test("the layout is the same every time, and loose pages go round the linked ones", () => {
  const nodes: KnowledgeGraphNode[] = [
    ...["a", "b", "c", "d", "e"].map((id) => ({ id, label: id })),
    { id: "loose", label: "Loose" },
  ]
  const edges = [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
    { source: "c", target: "d" },
    { source: "d", target: "e" },
  ]
  const first = layoutGraph(nodes, edges, { aspect: 1.5 })
  const again = layoutGraph(nodes, edges, { aspect: 1.5 })
  assert.deepEqual([...first], [...again])
  const loose = first.get("loose")!
  const linked = ["a", "b", "c", "d", "e"].map((id) => first.get(id)!)
  assert.ok(
    linked.every((p) => p.y > loose.y),
    "the one loose page sits above"
  )
})

test("a segment crosses a rectangle only where it passes through it", () => {
  const box = { x: 0, y: 0, width: 10, height: 10 }
  assert.equal(segmentCrossesRect(-5, 5, 15, 5, box), true)
  assert.equal(segmentCrossesRect(-5, -5, 15, -5, box), false)
  assert.equal(segmentCrossesRect(-5, 30, 30, -5, box), false)
})

test("labels take the first free place, keep off lines and never overlap", () => {
  const frame = { width: 400, height: 300 }
  const label = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    r: 5,
    width: 60,
    height: 18,
  })
  // A line straight down from the first node: its label leaves the place below for one that crosses nothing.
  const placed = placeLabels(
    [label("a", 100, 100), label("b", 130, 100)],
    {
      nodes: [
        { id: "a", x: 100, y: 100, r: 5 },
        { id: "b", x: 130, y: 100, r: 5 },
      ],
      segments: [[100, 100, 100, 250]],
    },
    frame
  )
  const a = placed.find((p) => p.id === "a")!
  assert.notEqual(a.slot, "below")
  for (const [i, one] of placed.entries())
    for (const other of placed.slice(i + 1))
      assert.ok(
        one.x + one.width <= other.x ||
          other.x + other.width <= one.x ||
          one.y + one.height <= other.y ||
          other.y + other.height <= one.y,
        `${one.id} and ${other.id} overlap`
      )
})

test("a label with no free place is left out, unless it is the node in hand", () => {
  const crowd = [
    { id: "a", x: 50, y: 50, r: 5, width: 300, height: 18 },
    { id: "b", x: 52, y: 52, r: 5, width: 300, height: 18 },
  ]
  const frame = { width: 120, height: 120 }
  const obstacles = { nodes: [], segments: [] }
  assert.equal(placeLabels(crowd, obstacles, frame).length, 0)
  assert.equal(
    placeLabels([{ ...crowd[0]!, force: true }], obstacles, frame).length,
    1
  )
})

test("the fit keeps every label inside the frame", () => {
  const points = [
    { x: -1, y: 0, left: 80, right: 80, top: 6, bottom: 30 },
    { x: 1, y: 0, left: 10, right: 10, top: 6, bottom: 6 },
    { x: 0, y: 1, left: 40, right: 40, top: 6, bottom: 30 },
  ]
  const fit = fitExtents(points, 600, 400, 20)
  for (const p of points) {
    const x = p.x * fit.scale + fit.x
    const y = p.y * fit.scale + fit.y
    assert.ok(x - p.left >= 19.99 && x + p.right <= 580.01, "inside sideways")
    assert.ok(
      y - p.top >= 19.99 && y + p.bottom <= 380.01,
      "inside up and down"
    )
  }
})
