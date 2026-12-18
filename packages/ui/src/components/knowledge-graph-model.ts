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

/**
 * Positions for every node, in a unit square around 0,0. Deterministic: the same graph always lands the same way, so
 * a page does not jump between renders and a screenshot can be compared. A force layout of our own: nodes repel,
 * links pull, a weak pull keeps loose nodes near the middle, and the step cools to zero. Hubs start in the middle.
 * About n² per step; large graphs take fewer steps.
 */
export function layoutGraph(
  nodes: KnowledgeGraphNode[],
  edges: KnowledgeGraphEdge[],
  options: { iterations?: number; focus?: string | null } = {}
): Map<string, Point> {
  const n = nodes.length
  const positions = new Map<string, Point>()
  if (!n) return positions
  if (n === 1) {
    positions.set(nodes[0]!.id, { x: 0, y: 0 })
    return positions
  }
  const near = adjacency(edges)
  const degree = (id: string) => near.get(id)?.size ?? 0
  const order = [...nodes].sort((a, b) =>
    a.id === options.focus
      ? -1
      : b.id === options.focus
        ? 1
        : degree(b.id) - degree(a.id) ||
          hash(a.id) - hash(b.id) ||
          a.id.localeCompare(b.id)
  )
  const index = new Map(order.map((node, i) => [node.id, i]))
  const xs = new Float64Array(n)
  const ys = new Float64Array(n)
  const golden = Math.PI * (3 - Math.sqrt(5))
  order.forEach((_, i) => {
    const r = Math.sqrt((i + 0.5) / n) * 0.5
    xs[i] = Math.cos(i * golden) * r
    ys[i] = Math.sin(i * golden) * r
  })
  const links: [number, number][] = []
  for (const edge of edges) {
    const a = index.get(edge.source)
    const b = index.get(edge.target)
    if (a !== undefined && b !== undefined && a !== b) links.push([a, b])
  }
  const k = Math.sqrt(1 / n) * 0.9
  const iterations = options.iterations ?? (n > 400 ? 60 : n > 150 ? 150 : 300)
  let temperature = 0.1
  const cooling = temperature / (iterations + 1)
  const dx = new Float64Array(n)
  const dy = new Float64Array(n)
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
      // Gravity, stronger for loose nodes so islands stay in view.
      const g = degree(order[i]!.id) ? 0.6 : 1.4
      dx[i]! -= xs[i]! * g * (k * 4)
      dy[i]! -= ys[i]! * g * (k * 4)
      const d = Math.sqrt(dx[i]! * dx[i]! + dy[i]! * dy[i]!) || 1
      const move = Math.min(d, temperature)
      xs[i]! += (dx[i]! / d) * move
      ys[i]! += (dy[i]! / d) * move
    }
    if (
      options.focus !== undefined &&
      options.focus !== null &&
      index.get(options.focus) === 0
    ) {
      xs[0] = 0
      ys[0] = 0
    }
    temperature -= cooling
  }
  order.forEach((node, i) => positions.set(node.id, { x: xs[i]!, y: ys[i]! }))
  return positions
}

/** A scale and offset that fit the points in a box of `width` × `height` with `padding` around. */
export function fitTransform(
  points: Point[],
  width: number,
  height: number,
  padding: number
) {
  if (!points.length) return { scale: 1, x: width / 2, y: height / 2 }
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
  const scale = Math.min(
    (width - padding * 2) / w,
    (height - padding * 2) / h,
    points.length === 1 ? 1 : Infinity
  )
  return {
    scale,
    x: width / 2 - ((minX + maxX) / 2) * scale,
    y: height / 2 - ((minY + maxY) / 2) * scale,
  }
}
