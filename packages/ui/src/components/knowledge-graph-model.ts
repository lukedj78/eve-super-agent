// The model behind `knowledge-graph`: wikilinks, a small markdown reader, neighbourhoods and a deterministic force
// layout. Pure functions with no React and no DOM, so the server, a test or another renderer can use them.

export type KnowledgeNodeKind = "note" | "document" | "tag"

export type KnowledgeGraphNode = {
  id: string
  label: string
  /** A note of the wiki (the default), a source document, or a tag. Drawn as a circle, a square or a diamond. */
  kind?: KnowledgeNodeKind
  /** `stale`: a source changed since it was written; `draft`: not published. Drawn as a ring. */
  status?: "stale" | "draft"
}

export type KnowledgeGraphEdge = {
  source: string
  target: string
  /** A [[wikilink]] between notes (default), a note's source document, or a tag. Sources and tags are dashed. */
  kind?: "link" | "source" | "tag"
}

export type Point = { x: number; y: number }

// --- Wikilinks -------------------------------------------------------------------------------------------------------

export type Wikilink = {
  /** The note it names: the text before any `|alias` or `#heading`. */
  title: string
  /** What the reader sees: the alias, or what was written. */
  label: string
  start: number
  end: number
}

const WIKILINK = /\[\[([^[\]\n]+?)\]\]/g

/** Every `[[Title]]`, `[[Title|alias]]` and `[[Title#heading]]` in a text, in order. */
export function parseWikilinks(text: string): Wikilink[] {
  const out: Wikilink[] = []
  for (const match of text.matchAll(WIKILINK)) {
    const [ref, alias] = match[1]!.split("|", 2) as [string, string | undefined]
    const title = ref.split("#", 1)[0]!.replace(/\s+/g, " ").trim()
    if (!title) continue
    out.push({
      title,
      label: (alias ?? ref).replace(/\s+/g, " ").trim() || title,
      start: match.index!,
      end: match.index! + match[0].length,
    })
  }
  return out
}

/**
 * The `[[` being typed at the caret, for completion: the words typed after it, and where they start. Null when the
 * caret is not inside an open `[[`.
 */
export function openWikilinkAt(
  text: string,
  caret: number
): { query: string; start: number } | null {
  const before = text.slice(0, caret)
  const open = before.lastIndexOf("[[")
  if (open === -1) return null
  const typed = before.slice(open + 2)
  if (/[\]\n|#]/.test(typed) || typed.length > 80) return null
  return { query: typed, start: open }
}

/** The text with the open `[[…` at the caret completed to `[[Title]]`, and where the caret goes after it. */
export function completeWikilink(
  text: string,
  caret: number,
  title: string
): { text: string; caret: number } | null {
  const open = openWikilinkAt(text, caret)
  if (!open) return null
  // Swallow a `]]` already typed after the caret.
  const after = text.slice(caret).startsWith("]]") ? caret + 2 : caret
  const link = `[[${title}]]`
  return {
    text: text.slice(0, open.start) + link + text.slice(after),
    caret: open.start + link.length,
  }
}

// --- Markdown, the part a note needs -----------------------------------------------------------------------------------

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong" | "em"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "wikilink"; title: string; label: string }

export type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "quote"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "rule" }

const INLINE =
  /(\[\[[^[\]\n]+?\]\])|(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|_[^_\n]+_)|(\[[^\]\n]+\]\([^)\s]+\))/

/** Inline markdown: wikilinks, `code`, **strong**, *emphasis*, [links](https://…). Anything else is text. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let rest = text
  while (rest) {
    const match = INLINE.exec(rest)
    if (!match) {
      out.push({ type: "text", text: rest })
      break
    }
    if (match.index)
      out.push({ type: "text", text: rest.slice(0, match.index) })
    const [whole, wiki, code, strong, em, link] = match
    if (wiki) {
      const [parsed] = parseWikilinks(wiki)
      out.push(
        parsed
          ? { type: "wikilink", title: parsed.title, label: parsed.label }
          : { type: "text", text: wiki }
      )
    } else if (code) out.push({ type: "code", text: code.slice(1, -1) })
    else if (strong)
      out.push({ type: "strong", children: parseInline(strong.slice(2, -2)) })
    else if (em)
      out.push({ type: "em", children: parseInline(em.slice(1, -1)) })
    else if (link) {
      const split = link.indexOf("](")
      const href = link.slice(split + 2, -1)
      const label = parseInline(link.slice(1, split))
      out.push(
        /^(https?:|mailto:|\/|#)/i.test(href)
          ? { type: "link", href, children: label }
          : { type: "text", text: whole }
      )
    }
    rest = rest.slice(match.index + whole.length)
  }
  return out
}

/** Block markdown: headings, paragraphs, lists, quotes, fenced code and rules. Enough for a note; no HTML is passed through. */
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n")
  const blocks: Block[] = []
  let i = 0
  const para: string[] = []
  const flush = () => {
    if (para.length)
      blocks.push({ type: "paragraph", children: parseInline(para.join(" ")) })
    para.length = 0
  }
  while (i < lines.length) {
    const line = lines[i]!
    const trimmed = line.trim()
    if (!trimmed) {
      flush()
      i++
      continue
    }
    if (trimmed.startsWith("```")) {
      flush()
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i]!.trim().startsWith("```"))
        code.push(lines[i++]!)
      i++
      blocks.push({ type: "code", text: code.join("\n") })
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed)
    if (heading) {
      flush()
      blocks.push({
        type: "heading",
        level: heading[1]!.length as 1 | 2 | 3 | 4,
        children: parseInline(heading[2]!),
      })
      i++
      continue
    }
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flush()
      blocks.push({ type: "rule" })
      i++
      continue
    }
    const bullet = /^([-*]|\d+[.)])\s+/
    if (bullet.test(trimmed)) {
      flush()
      const ordered = /^\d/.test(trimmed)
      const items: Inline[][] = []
      while (
        i < lines.length &&
        bullet.test(lines[i]!.trim()) &&
        /^\d/.test(lines[i]!.trim()) === ordered
      ) {
        items.push(parseInline(lines[i]!.trim().replace(bullet, "")))
        i++
      }
      blocks.push({ type: "list", ordered, items })
      continue
    }
    if (trimmed.startsWith(">")) {
      flush()
      const quote: string[] = []
      while (i < lines.length && lines[i]!.trim().startsWith(">"))
        quote.push(lines[i++]!.trim().replace(/^>\s?/, ""))
      blocks.push({ type: "quote", children: parseInline(quote.join(" ")) })
      continue
    }
    para.push(trimmed)
    i++
  }
  flush()
  return blocks
}

// --- Neighbourhood and layout ------------------------------------------------------------------------------------------

/** Neighbours of every node, both directions. */
export function adjacency(
  edges: KnowledgeGraphEdge[]
): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>()
  const add = (a: string, b: string) => {
    if (!out.has(a)) out.set(a, new Set())
    out.get(a)!.add(b)
  }
  for (const edge of edges) {
    if (edge.source === edge.target) continue
    add(edge.source, edge.target)
    add(edge.target, edge.source)
  }
  return out
}

/** The ids within `depth` steps of `focus`, the focus included. */
export function neighborhood(
  edges: KnowledgeGraphEdge[],
  focus: string,
  depth: number
): Set<string> {
  const near = adjacency(edges)
  const seen = new Set([focus])
  let ring = [focus]
  for (let step = 0; step < depth; step++) {
    const next: string[] = []
    for (const id of ring)
      for (const other of near.get(id) ?? [])
        if (!seen.has(other)) {
          seen.add(other)
          next.push(other)
        }
    ring = next
  }
  return seen
}

/** The nodes and edges a view shows: only the kinds asked for and, with a focus, only its neighbourhood. */
export function visibleGraph(
  nodes: KnowledgeGraphNode[],
  edges: KnowledgeGraphEdge[],
  options: {
    kinds?: KnowledgeNodeKind[]
    focus?: string | null
    depth?: number
  } = {}
): { nodes: KnowledgeGraphNode[]; edges: KnowledgeGraphEdge[] } {
  const kinds = options.kinds ? new Set(options.kinds) : null
  let kept = kinds ? nodes.filter((n) => kinds.has(n.kind ?? "note")) : nodes
  let ids = new Set(kept.map((n) => n.id))
  let keptEdges = edges.filter(
    (e) => ids.has(e.source) && ids.has(e.target) && e.source !== e.target
  )
  if (options.focus && ids.has(options.focus)) {
    const near = neighborhood(keptEdges, options.focus, options.depth ?? 1)
    kept = kept.filter((n) => near.has(n.id))
    ids = new Set(kept.map((n) => n.id))
    keptEdges = keptEdges.filter((e) => ids.has(e.source) && ids.has(e.target))
  }
  return { nodes: kept, edges: keptEdges }
}

function hash(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const EDGE_RANK: Record<NonNullable<KnowledgeGraphEdge["kind"]>, number> = {
  link: 0,
  source: 1,
  tag: 2,
}

/** A line to draw: one per pair of nodes, whichever way the links go. */
export type DrawnEdge = {
  source: string
  target: string
  kind: NonNullable<KnowledgeGraphEdge["kind"]>
  /** Linked both ways. */
  both: boolean
}

/**
 * One line per pair of nodes. A link both ways, or a wikilink and a source between the same two, would be two strokes
 * on top of each other, darker than the rest for no reason: they are drawn once. A wikilink wins over a source, a
 * source over a tag.
 */
export function drawnEdges(edges: KnowledgeGraphEdge[]): DrawnEdge[] {
  const pairs = new Map<string, DrawnEdge>()
  for (const edge of edges) {
    if (edge.source === edge.target) continue
    const kind = edge.kind ?? "link"
    const key =
      edge.source < edge.target
        ? `${edge.source}\u0000${edge.target}`
        : `${edge.target}\u0000${edge.source}`
    const seen = pairs.get(key)
    if (!seen) {
      pairs.set(key, {
        source: edge.source,
        target: edge.target,
        kind,
        both: false,
      })
      continue
    }
    if (seen.source !== edge.source) seen.both = true
    if (EDGE_RANK[kind] < EDGE_RANK[seen.kind]) seen.kind = kind
  }
  return [...pairs.values()]
}

/** The distance two linked nodes settle at, in the layout's unit square. */
export function idealEdgeLength(count: number) {
  return Math.sqrt(1 / Math.max(count, 1)) * 0.9
}

/**
 * Positions for every node, around 0,0. Deterministic: the same graph always lands the same way, so a page does not
 * jump between renders and a screenshot can be compared. A force layout of our own: nodes repel, links pull, a weak
 * pull keeps the graph together, and the step cools to zero. Hubs start in the middle; the focus, when there is one,
 * stays there.
 *
 * `aspect` (width / height of the frame) shapes the cloud like the frame, so a tall phone frame is filled instead of
 * holding a small round graph in its middle. Nodes with no link float on a ring around the linked ones, where they
 * neither cross a line nor hide inside a cluster.
 */
export function layoutGraph(
  nodes: KnowledgeGraphNode[],
  edges: KnowledgeGraphEdge[],
  options: { iterations?: number; focus?: string | null; aspect?: number } = {}
): Map<string, Point> {
  const positions = new Map<string, Point>()
  if (!nodes.length) return positions
  const near = adjacency(edges)
  const ids = new Set(nodes.map((n) => n.id))
  const degree = (id: string) =>
    [...(near.get(id) ?? [])].filter((other) => ids.has(other)).length
  // A small graph does not fill the frame anyway (links keep a natural length): it is shaped less, so it stays round
  // rather than flattened.
  const shaping = Math.min(1, 0.4 + nodes.length / 40)
  const aspect = Math.min(2.5, Math.max(0.4, options.aspect ?? 1)) ** shaping
  // Gravity per axis: weaker along the long side of the frame. A cloud held by a pull g spreads as 1/√g, so
  // aspect² between the two axes gives a cloud as wide, for its height, as the frame.
  const ax = 1 / aspect
  const ay = aspect
  const stretchX = Math.sqrt(aspect)
  const stretchY = 1 / Math.sqrt(aspect)
  const byId = (a: KnowledgeGraphNode, b: KnowledgeGraphNode) =>
    hash(a.id) - hash(b.id) || a.id.localeCompare(b.id)

  const linked = nodes.filter((n) => n.id === options.focus || degree(n.id) > 0)
  const loose = nodes.filter((n) => !linked.includes(n)).sort(byId)

  const n = linked.length
  if (n === 1) positions.set(linked[0]!.id, { x: 0, y: 0 })
  if (n > 1) {
    const order = [...linked].sort((a, b) =>
      a.id === options.focus
        ? -1
        : b.id === options.focus
          ? 1
          : degree(b.id) - degree(a.id) || byId(a, b)
    )
    const index = new Map(order.map((node, i) => [node.id, i]))
    const xs = new Float64Array(n)
    const ys = new Float64Array(n)
    const golden = Math.PI * (3 - Math.sqrt(5))
    order.forEach((_, i) => {
      const r = Math.sqrt((i + 0.5) / n) * 0.5
      xs[i] = Math.cos(i * golden) * r * stretchX
      ys[i] = Math.sin(i * golden) * r * stretchY
    })
    const links: [number, number][] = []
    for (const edge of drawnEdges(edges)) {
      const a = index.get(edge.source)
      const b = index.get(edge.target)
      if (a !== undefined && b !== undefined) links.push([a, b])
    }
    const k = idealEdgeLength(n)
    const iterations =
      options.iterations ?? (n > 400 ? 60 : n > 150 ? 150 : 300)
    let temperature = 0.1
    const cooling = temperature / (iterations + 1)
    const dx = new Float64Array(n)
    const dy = new Float64Array(n)
    const pinned =
      options.focus !== undefined &&
      options.focus !== null &&
      index.get(options.focus) === 0
    for (let step = 0; step < iterations; step++) {
      dx.fill(0)
      dy.fill(0)
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          let x = xs[i]! - xs[j]!
          let y = ys[i]! - ys[j]!
          let d2 = x * x + y * y
          if (d2 < 1e-9) {
            // Two nodes on one spot: push them apart along a direction of their own.
            x = ((hash(`${i}:${j}`) % 1000) / 1000 - 0.5) * 1e-3
            y = ((hash(`${j}:${i}`) % 1000) / 1000 - 0.5) * 1e-3
            d2 = x * x + y * y
          }
          const force = (k * k) / d2
          dx[i]! += x * force
          dy[i]! += y * force
          dx[j]! -= x * force
          dy[j]! -= y * force
        }
      for (const [a, b] of links) {
        const x = xs[a]! - xs[b]!
        const y = ys[a]! - ys[b]!
        const d = Math.sqrt(x * x + y * y) || 1e-6
        const force = d / k
        dx[a]! -= x * force
        dy[a]! -= y * force
        dx[b]! += x * force
        dy[b]! += y * force
      }
      for (let i = 0; i < n; i++) {
        const g = 0.6 * k * 4
        dx[i]! -= xs[i]! * g * ax
        dy[i]! -= ys[i]! * g * ay
        const d = Math.sqrt(dx[i]! * dx[i]! + dy[i]! * dy[i]!) || 1
        const move = Math.min(d, temperature)
        xs[i]! += (dx[i]! / d) * move
        ys[i]! += (dy[i]! / d) * move
      }
      if (pinned) {
        xs[0] = 0
        ys[0] = 0
      }
      temperature -= cooling
    }
    order.forEach((node, i) => positions.set(node.id, { x: xs[i]!, y: ys[i]! }))
  }

  if (!loose.length) return positions
  const m = loose.length
  if (!n) {
    // Nothing is linked: a sunflower, shaped like the frame.
    const golden = Math.PI * (3 - Math.sqrt(5))
    loose.forEach((node, i) => {
      const r = m === 1 ? 0 : Math.sqrt((i + 0.5) / m) * 0.5
      positions.set(node.id, {
        x: Math.cos(i * golden) * r * stretchX,
        y: Math.sin(i * golden) * r * stretchY,
      })
    })
    return positions
  }
  // The loose nodes go round the linked ones, on a rounded rectangle (a superellipse) a step outside them: it follows
  // the frame's shape better than a circle and leaves no empty corners.
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of positions.values()) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  const step = idealEdgeLength(n + m)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const rx = Math.max((maxX - minX) / 2, step) + step * 1.1
  const ry = Math.max((maxY - minY) / 2, step) + step * 1.1
  loose.forEach((node, i) => {
    // From the top, clockwise and evenly spaced: one loose page sits centred above the graph, not in a corner that
    // would push the rest off centre.
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / m
    const c = Math.cos(t)
    const s = Math.sin(t)
    positions.set(node.id, {
      x: cx + rx * Math.sign(c) * Math.sqrt(Math.abs(c)),
      y: cy + ry * Math.sign(s) * Math.sqrt(Math.abs(s)),
    })
  })
  return positions
}

export type Padding = {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * A scale and offset that fit the points in a box of `width` × `height` with `padding` around. `maxScale` keeps a
 * graph of two or three nodes from being stretched across the whole frame.
 */
export function fitTransform(
  points: Point[],
  width: number,
  height: number,
  padding: number | Padding,
  maxScale = Infinity
) {
  const pad =
    typeof padding === "number"
      ? { top: padding, right: padding, bottom: padding, left: padding }
      : padding
  const innerX = width - pad.left - pad.right
  const innerY = height - pad.top - pad.bottom
  const centerX = pad.left + innerX / 2
  const centerY = pad.top + innerY / 2
  if (!points.length) return { scale: 1, x: centerX, y: centerY }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  const w = Math.max(maxX - minX, 1e-6)
  const h = Math.max(maxY - minY, 1e-6)
  const scale = Math.max(
    1e-6,
    Math.min(
      innerX / w,
      innerY / h,
      maxScale,
      points.length === 1 ? 1 : Infinity
    )
  )
  return {
    scale,
    x: centerX - ((minX + maxX) / 2) * scale,
    y: centerY - ((minY + maxY) / 2) * scale,
  }
}

/** A point with the room its drawing takes around it on screen, in pixels (its shape, and its label below). */
export type Extent = Point & {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * Like `fitTransform`, but each point brings the room its label takes on screen, which does not grow with the zoom: the
 * largest scale at which every node and label is inside the frame, centred. Labels at the edges decide the margins,
 * not the longest label of the graph wherever it is.
 */
export function fitExtents(
  points: Extent[],
  width: number,
  height: number,
  margin: number,
  maxScale = Infinity
) {
  if (!points.length) return { scale: 1, x: width / 2, y: height / 2 }
  // The interval the offset may take on one axis at a scale; empty (lo > hi) when the scale is too large.
  const range = (
    scale: number,
    size: number,
    at: (p: Extent) => number,
    before: (p: Extent) => number,
    after: (p: Extent) => number
  ) => {
    let lo = -Infinity
    let hi = Infinity
    for (const p of points) {
      lo = Math.max(lo, margin + before(p) - at(p) * scale)
      hi = Math.min(hi, size - margin - after(p) - at(p) * scale)
    }
    return { lo, hi }
  }
  const fits = (scale: number) => {
    const x = range(
      scale,
      width,
      (p) => p.x,
      (p) => p.left,
      (p) => p.right
    )
    const y = range(
      scale,
      height,
      (p) => p.y,
      (p) => p.top,
      (p) => p.bottom
    )
    return x.lo <= x.hi && y.lo <= y.hi ? { x, y } : null
  }
  let low = 0
  let high = Math.min(maxScale, points.length === 1 ? 1 : 1e6)
  if (fits(high)) low = high
  else
    for (let step = 0; step < 40; step++) {
      const mid = (low + high) / 2
      if (fits(mid)) low = mid
      else high = mid
    }
  const scale = Math.max(low, 1e-6)
  const room = fits(scale)
  if (!room) {
    // Not even a point fits (labels wider than the frame): centre it and let the labels find their own place.
    const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length
    const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length
    return { scale, x: width / 2 - cx * scale, y: height / 2 - cy * scale }
  }
  return {
    scale,
    x: (room.x.lo + room.x.hi) / 2,
    y: (room.y.lo + room.y.hi) / 2,
  }
}

// --- Labels ------------------------------------------------------------------------------------------------------------

export type Rect = { x: number; y: number; width: number; height: number }

/** Where a label can sit around its node, in the order they are tried: below first, like a caption. */
export const LABEL_SLOTS = [
  "below",
  "above",
  "right",
  "left",
  "below-right",
  "below-left",
  "above-right",
  "above-left",
] as const
export type LabelSlot = (typeof LABEL_SLOTS)[number]

export type LabelRequest = {
  id: string
  /** The node's centre and radius, in pixels. */
  x: number
  y: number
  r: number
  width: number
  height: number
  /** Drawn even where it cannot avoid another label (the node in hand and its neighbours). */
  force?: boolean
  /** The slot it had before: kept when it is still free, so labels do not jump when the light moves. */
  prefer?: LabelSlot
}

export type PlacedLabel = Rect & { id: string; slot: LabelSlot }

function slotRect(label: LabelRequest, slot: LabelSlot, gap: number): Rect {
  const { x, y, r, width: w, height: h } = label
  const d = r * Math.SQRT1_2 + gap * 0.5
  const [cx, cy] =
    slot === "below"
      ? [x, y + r + gap + h / 2]
      : slot === "above"
        ? [x, y - r - gap - h / 2]
        : slot === "right"
          ? [x + r + gap + w / 2, y]
          : slot === "left"
            ? [x - r - gap - w / 2, y]
            : slot === "below-right"
              ? [x + d + w / 2, y + d + h / 2]
              : slot === "below-left"
                ? [x - d - w / 2, y + d + h / 2]
                : slot === "above-right"
                  ? [x + d + w / 2, y - d - h / 2]
                  : [x - d - w / 2, y - d - h / 2]
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h }
}

function overlaps(a: Rect, b: Rect, margin: number) {
  return (
    a.x < b.x + b.width + margin &&
    b.x < a.x + a.width + margin &&
    a.y < b.y + b.height + margin &&
    b.y < a.y + a.height + margin
  )
}

function touchesCircle(rect: Rect, x: number, y: number, r: number) {
  const nx = Math.max(rect.x, Math.min(x, rect.x + rect.width))
  const ny = Math.max(rect.y, Math.min(y, rect.y + rect.height))
  return (nx - x) ** 2 + (ny - y) ** 2 < r * r
}

/** Whether the segment crosses the rectangle (Liang–Barsky). */
export function segmentCrossesRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: Rect
) {
  const dx = x2 - x1
  const dy = y2 - y1
  let t0 = 0
  let t1 = 1
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0
    const t = q / p
    if (p < 0) {
      if (t > t1) return false
      if (t > t0) t0 = t
    } else {
      if (t < t0) return false
      if (t < t1) t1 = t
    }
    return true
  }
  return (
    clip(-dx, x1 - rect.x) &&
    clip(dx, rect.x + rect.width - x1) &&
    clip(-dy, y1 - rect.y) &&
    clip(dy, rect.y + rect.height - y1)
  )
}

/**
 * Places labels so they can be read: each tries the slots around its node and takes the first that touches no other
 * label, keeps clear of other nodes (so it cannot be taken for theirs) and stays in the frame, crossing as few lines
 * as it can. A label that finds no such place is left
 * out, unless it is forced: then it takes the place that covers least, and is drawn on top. Labels come in order of
 * importance; the first ones get the best places.
 */
export function placeLabels(
  labels: LabelRequest[],
  obstacles: {
    nodes: { id: string; x: number; y: number; r: number }[]
    segments: [number, number, number, number][]
  },
  frame: { width: number; height: number; margin?: number },
  options: {
    gap?: number
    spacing?: number
    /** Places no label may cover: the zoom controls. */
    reserved?: Rect[]
  } = {}
): PlacedLabel[] {
  const gap = options.gap ?? 4
  const spacing = options.spacing ?? 3
  const margin = frame.margin ?? 4
  const reserved = options.reserved ?? []
  const placed: PlacedLabel[] = []
  for (const label of labels) {
    let best: { rect: Rect; slot: LabelSlot; cost: number } | null = null
    const slots = label.prefer
      ? [label.prefer, ...LABEL_SLOTS.filter((s) => s !== label.prefer)]
      : LABEL_SLOTS
    for (const [rank, slot] of slots.entries()) {
      const rect = slotRect(label, slot, gap)
      let blocked = 0
      if (
        rect.x < margin ||
        rect.y < margin ||
        rect.x + rect.width > frame.width - margin ||
        rect.y + rect.height > frame.height - margin
      )
        blocked += 4
      for (const other of placed)
        if (overlaps(rect, other, spacing)) blocked += 3
      for (const area of reserved)
        if (overlaps(rect, area, spacing)) blocked += 3
      for (const node of obstacles.nodes) {
        if (node.id === label.id) continue
        // Covering a node hides it; sitting right beside one makes the label read as that node's.
        if (touchesCircle(rect, node.x, node.y, node.r + 2)) blocked += 2
        else if (touchesCircle(rect, node.x, node.y, node.r + 7)) blocked += 1
      }
      let crossings = 0
      for (const [x1, y1, x2, y2] of obstacles.segments)
        if (segmentCrossesRect(x1, y1, x2, y2, rect)) crossings++
      const cost = blocked * 1000 + crossings * 10 + rank
      if (!best || cost < best.cost) best = { rect, slot, cost }
      if (cost === 0) break
    }
    if (!best || (best.cost >= 1000 && !label.force)) continue
    placed.push({ ...best.rect, id: label.id, slot: best.slot })
  }
  return placed
}
