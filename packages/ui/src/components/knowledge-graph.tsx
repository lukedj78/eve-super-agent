"use client"

// knowledge-graph: a linked notebook's two views, built to stand on its own as an item of the ui-agent registry.
//   <KnowledgeGraph>     notes, documents and tags as a graph: the whole of it, or the neighbourhood of one note; select,
//                        open, filter by kind, highlight what a search matches, pan and zoom.
//   <KnowledgeNoteBody>  a note's markdown with its [[wikilinks]] as links (or as "not written yet" when no note has the
//                        title).
// The data comes in as props (nodes, edges, selection, filters) and everything that happens goes out as events: no
// fetching, no router, no store. Colours, type and radii are the design's tokens; icons are the kit's Icon. Our own
// design: the idea of a notebook graph is common, the drawing and the layout (knowledge-graph-model.ts) are written here.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { cn } from "@eve-super-agent/ui/lib/cn"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Typeset } from "@eve-super-agent/ui/components/typography"
import {
  adjacency,
  fitTransform,
  layoutGraph,
  parseMarkdown,
  visibleGraph,
  type Block,
  type Inline,
  type KnowledgeGraphEdge,
  type KnowledgeGraphNode,
  type KnowledgeNodeKind,
  type Point,
} from "@eve-super-agent/ui/components/knowledge-graph-model"

type KnowledgeGraphLabels = {
  zoomIn: string
  zoomOut: string
  fit: string
  kinds: Record<KnowledgeNodeKind, string>
  stale: string
  draft: string
  selected: string
}

const DEFAULT_LABELS: KnowledgeGraphLabels = {
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Fit to view",
  kinds: { note: "note", document: "document", tag: "tag" },
  stale: "sources changed",
  draft: "draft",
  selected: "selected",
}

type KnowledgeGraphProps = {
  nodes: KnowledgeGraphNode[]
  edges: KnowledgeGraphEdge[]
  /** The node shown as chosen; its neighbours stay bright and the rest fade. */
  selectedId?: string | null
  /** A click, or Space on a focused node. */
  onSelect?: (id: string) => void
  /** A double click, or Enter on a focused node: open the note or document. */
  onOpen?: (id: string) => void
  /** Show only the neighbourhood of this node, `depth` steps out (a note's local graph). */
  focusId?: string | null
  depth?: number
  /** Kinds to show; all when omitted. */
  kinds?: KnowledgeNodeKind[]
  /** Nodes whose label contains these words are ringed (a search in the graph). */
  query?: string
  /** `full`: a page of its own, with pan, zoom and controls. `local`: a small panel beside a note, still. */
  variant?: "full" | "local"
  /** Which labels show: `auto` (chosen, hovered, matched, hubs, and all of a small graph), `all`, or `none`. */
  labels?: "auto" | "all" | "none"
  /** Words for the controls and for screen readers, in the page's language. */
  text?: Partial<KnowledgeGraphLabels>
  /** What the graph shows, for screen readers ("Graph of 24 notes"). */
  "aria-label": string
  className?: string
}

type View = { k: number; x: number; y: number }

const LABEL_ROOM = 88
const PADDING = 48
const FITTED: View = { k: 1, x: 0, y: 0 }

function nodeRadius(
  kind: KnowledgeNodeKind,
  degree: number,
  variant: "full" | "local"
) {
  const base = variant === "local" ? 3.5 : 4.5
  const grow = Math.min(
    variant === "local" ? 3 : 6,
    Math.sqrt(degree) * (variant === "local" ? 1 : 1.6)
  )
  return kind === "tag" ? base : base + grow
}

function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function KnowledgeGraph({
  nodes,
  edges,
  selectedId = null,
  onSelect,
  onOpen,
  focusId = null,
  depth = 1,
  kinds,
  query = "",
  variant = "full",
  labels = "auto",
  text,
  className,
  "aria-label": ariaLabel,
}: KnowledgeGraphProps) {
  const t = {
    ...DEFAULT_LABELS,
    ...text,
    kinds: { ...DEFAULT_LABELS.kinds, ...text?.kinds },
  }
  const titleId = useId()
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({
    width: variant === "local" ? 320 : 720,
    height: variant === "local" ? 200 : 480,
  })
  // The pan and zoom belong to one graph: a new graph or filter starts fitted again.
  const [viewOf, setViewOf] = useState<{ graph: unknown; view: View }>({
    graph: null,
    view: FITTED,
  })
  const [hovered, setHovered] = useState<string | null>(null)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const interactive = variant === "full"

  const shown = useMemo(
    () => visibleGraph(nodes, edges, { kinds, focus: focusId, depth }),
    [nodes, edges, kinds, focusId, depth]
  )
  const near = useMemo(() => adjacency(shown.edges), [shown.edges])
  const positions = useMemo(
    () => layoutGraph(shown.nodes, shown.edges, { focus: focusId }),
    [shown, focusId]
  )
  const view = viewOf.graph === shown ? viewOf.view : FITTED
  const setView = (next: View | ((v: View) => View)) =>
    setViewOf((current) => {
      const base = current.graph === shown ? current.view : FITTED
      return {
        graph: shown,
        view: typeof next === "function" ? next(base) : next,
      }
    })
  const fit = useMemo(
    () =>
      // Labels sit to the right of their node: the nodes fit in the width less room for one label, so the rightmost
      // label stays inside the frame instead of being cut at the edge.
      fitTransform(
        [...positions.values()],
        size.width - Math.min(LABEL_ROOM, size.width * 0.2),
        size.height,
        // On a phone the frame is narrow: a smaller margin keeps the nodes apart.
        variant === "local" ? 24 : Math.min(PADDING, size.width / 12)
      ),
    [positions, size, variant]
  )
  const at = (id: string): Point => {
    const p = positions.get(id) ?? { x: 0, y: 0 }
    return {
      x: p.x * fit.scale * view.k + fit.x * view.k + view.x,
      y: p.y * fit.scale * view.k + fit.y * view.k + view.y,
    }
  }

  // The view follows the box it is drawn in.
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect
      if (box && box.width > 0 && box.height > 0)
        setSize({
          width: Math.round(box.width),
          height: Math.round(box.height),
        })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const zoomBy = (factor: number, cx = size.width / 2, cy = size.height / 2) =>
    setView((v) => {
      const k = Math.min(6, Math.max(0.3, v.k * factor))
      const ratio = k / v.k
      return { k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio }
    })

  // Wheel zoom needs a listener that can stop the page from scrolling.
  useEffect(() => {
    const element = frame.current
    if (!element || !interactive) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = element.getBoundingClientRect()
      zoomBy(
        Math.exp(-event.deltaY * 0.0015),
        event.clientX - box.left,
        event.clientY - box.top
      )
    }
    element.addEventListener("wheel", onWheel, { passive: false })
    return () => element.removeEventListener("wheel", onWheel)
  })

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (
      !interactive ||
      event.button !== 0 ||
      (event.target as Element).closest("[data-node]")
    )
      return
    drag.current = { x: event.clientX, y: event.clientY, view }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const start = drag.current
    if (!start) return
    setView({
      ...start.view,
      x: start.view.x + event.clientX - start.x,
      y: start.view.y + event.clientY - start.y,
    })
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const active = hovered ?? selectedId
  const lit = useMemo(() => {
    if (!active) return null
    return new Set([active, ...(near.get(active) ?? [])])
  }, [active, near])
  const terms = words(query)
  const matches = (node: KnowledgeGraphNode) =>
    terms.length > 0 &&
    terms.every((term) => node.label.toLowerCase().includes(term))
  const small = shown.nodes.length <= 24
  const showLabel = (node: KnowledgeGraphNode) =>
    labels === "all" ||
    (labels === "auto" &&
      (node.id === selectedId ||
        node.id === hovered ||
        node.id === focusId ||
        matches(node) ||
        (lit?.has(node.id) ?? false) ||
        (variant === "full" && (small || (near.get(node.id)?.size ?? 0) >= 3))))

  const describe = (node: KnowledgeGraphNode) =>
    [
      node.label,
      t.kinds[node.kind ?? "note"],
      node.status === "stale"
        ? t.stale
        : node.status === "draft"
          ? t.draft
          : null,
    ]
      .filter(Boolean)
      .join(", ")

  const onNodeKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === "Enter") {
      event.preventDefault()
      onOpen?.(id)
    } else if (event.key === " ") {
      event.preventDefault()
      onSelect?.(id)
    }
  }

  return (
    <div
      ref={frame}
      data-slot="knowledge-graph"
      data-variant={variant}
      className={cn(
        "relative min-h-0 w-full overflow-hidden select-none",
        variant === "full" ? "h-full min-h-80 touch-none" : "h-50",
        className
      )}
    >
      <svg
        role="group"
        aria-labelledby={titleId}
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        className={cn(
          "block size-full",
          interactive && "cursor-grab active:cursor-grabbing"
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <title id={titleId}>{ariaLabel}</title>
        <g aria-hidden="true">
          {shown.edges.map((edge) => {
            const a = at(edge.source)
            const b = at(edge.target)
            const on =
              !lit ||
              (lit.has(edge.source) &&
                lit.has(edge.target) &&
                (edge.source === active || edge.target === active))
            return (
              <line
                key={`${edge.source}>${edge.target}:${edge.kind ?? "link"}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                strokeWidth={lit && on ? 1.25 : 1}
                strokeDasharray={
                  edge.kind === "source" || edge.kind === "tag"
                    ? "3 3"
                    : undefined
                }
                className={cn(
                  "transition-[stroke,opacity] duration-(--motion-duration) motion-reduce:transition-none",
                  lit && on
                    ? "stroke-(--foreground) opacity-60"
                    : "stroke-(--border)",
                  lit && !on && "opacity-30"
                )}
              />
            )
          })}
        </g>
        {shown.nodes.map((node) => {
          const p = at(node.id)
          const kind = node.kind ?? "note"
          const degree = near.get(node.id)?.size ?? 0
          const r =
            nodeRadius(kind, degree, variant) *
            (node.id === selectedId || node.id === focusId ? 1.35 : 1)
          const strong =
            node.id === selectedId ||
            node.id === focusId ||
            (lit?.has(node.id) ?? false)
          const faded = lit !== null && !lit.has(node.id)
          const fill =
            kind === "document"
              ? "fill-(--info)"
              : kind === "tag"
                ? "fill-(--violet)"
                : strong || degree >= 3
                  ? "fill-(--foreground)"
                  : "fill-(--muted-foreground)"
          return (
            <g
              key={node.id}
              data-node={node.id}
              role="button"
              tabIndex={0}
              aria-label={describe(node)}
              aria-pressed={node.id === selectedId}
              transform={`translate(${p.x} ${p.y})`}
              className={cn(
                "group/node cursor-pointer transition-opacity duration-(--motion-duration) outline-none motion-reduce:transition-none",
                faded && "opacity-35"
              )}
              onClick={() => onSelect?.(node.id)}
              onDoubleClick={() => onOpen?.(node.id)}
              onKeyDown={(event) => onNodeKey(event, node.id)}
              onPointerEnter={() => setHovered(node.id)}
              onPointerLeave={() =>
                setHovered((h) => (h === node.id ? null : h))
              }
              onFocus={() => setHovered(node.id)}
              onBlur={() => setHovered((h) => (h === node.id ? null : h))}
            >
              {/* A larger target than the dot, for a finger. */}
              <circle r={Math.max(r + 6, 12)} className="fill-transparent" />
              <circle
                r={r + 4}
                className="fill-none stroke-(--ring) stroke-2 opacity-0 group-focus-visible/node:opacity-100"
              />
              {matches(node) && (
                <circle
                  r={r + 3.5}
                  className="fill-none stroke-(--ring) stroke-[1.5]"
                />
              )}
              {node.status === "stale" && (
                <circle
                  r={r + 2.5}
                  className="fill-none stroke-(--warning) stroke-[1.5]"
                />
              )}
              {node.status === "draft" && (
                <circle
                  r={r + 2.5}
                  strokeDasharray="2 2"
                  className="fill-none stroke-(--muted-foreground) stroke-1"
                />
              )}
              {kind === "document" ? (
                <rect
                  x={-r * 0.85}
                  y={-r * 0.85}
                  width={r * 1.7}
                  height={r * 1.7}
                  rx={1.5}
                  className={fill}
                />
              ) : kind === "tag" ? (
                <rect
                  x={-r * 0.75}
                  y={-r * 0.75}
                  width={r * 1.5}
                  height={r * 1.5}
                  transform="rotate(45)"
                  className={fill}
                />
              ) : (
                <circle r={r} className={fill} />
              )}
              {showLabel(node) && (
                <text
                  x={r + 6}
                  y={4}
                  className={cn(
                    "stroke-(--card) stroke-[3px] text-[12px] [paint-order:stroke] [stroke-linejoin:round]",
                    strong || matches(node)
                      ? "fill-(--foreground) font-label"
                      : "fill-(--muted-foreground)"
                  )}
                >
                  {node.label.length > 32
                    ? `${node.label.slice(0, 31)}…`
                    : node.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {interactive && (
        <div
          data-slot="knowledge-graph-controls"
          className="absolute right-(--space-12) bottom-(--space-12) flex flex-col gap-(--space-4)"
        >
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t.zoomIn}
            onClick={() => zoomBy(1.3)}
          >
            <Icon name="plus" />
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t.zoomOut}
            onClick={() => zoomBy(1 / 1.3)}
          >
            <Icon name="minus" />
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t.fit}
            onClick={() => setView(FITTED)}
          >
            <Icon name="maximize" />
          </Button>
        </div>
      )}
    </div>
  )
}

// --- The note ----------------------------------------------------------------------------------------------------------

type WikilinkTarget = { href: string } | null

type KnowledgeNoteBodyProps = {
  /** The note's markdown. */
  source: string
  /** Where a [[Title]] goes, or null while no note has that title (drawn as "not written yet"). */
  resolve?: (title: string) => WikilinkTarget
  /** Draws a resolved link: pass the app's own link component (Next's Link) so navigation stays in the app. */
  renderLink?: (link: {
    href: string
    title: string
    children: ReactNode
    className: string
  }) => ReactNode
  /** The words a missing link's tooltip says. */
  missingLabel?: string
  className?: string
}

const WIKILINK_CLASS =
  "text-(--link) underline decoration-[color-mix(in_srgb,var(--link)_45%,transparent)] underline-offset-[0.2em] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring) rounded-[2px]"
const MISSING_CLASS =
  "text-muted-foreground underline decoration-dashed decoration-(--border) underline-offset-[0.2em]"

function KnowledgeNoteBody({
  source,
  resolve,
  renderLink,
  missingLabel = "Not written yet",
  className,
}: KnowledgeNoteBodyProps) {
  const blocks = useMemo(() => parseMarkdown(source), [source])
  const inline = (items: Inline[], key: string): ReactNode[] =>
    items.map((item, i) => {
      const k = `${key}.${i}`
      switch (item.type) {
        case "text":
          return item.text
        case "code":
          return <code key={k}>{item.text}</code>
        case "strong":
          return <strong key={k}>{inline(item.children, k)}</strong>
        case "em":
          return <em key={k}>{inline(item.children, k)}</em>
        case "link":
          return (
            <a
              key={k}
              href={item.href}
              target={item.href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
            >
              {inline(item.children, k)}
            </a>
          )
        case "wikilink": {
          const target = resolve?.(item.title) ?? null
          if (!target)
            return (
              <span
                key={k}
                data-slot="wikilink"
                data-missing=""
                title={missingLabel}
                className={MISSING_CLASS}
              >
                {item.label}
              </span>
            )
          return renderLink ? (
            <span key={k} data-slot="wikilink">
              {renderLink({
                href: target.href,
                title: item.title,
                children: item.label,
                className: WIKILINK_CLASS,
              })}
            </span>
          ) : (
            <a
              key={k}
              data-slot="wikilink"
              href={target.href}
              className={WIKILINK_CLASS}
            >
              {item.label}
            </a>
          )
        }
      }
    })
  const block = (b: Block, i: number) => {
    const key = `b${i}`
    switch (b.type) {
      case "heading": {
        const Heading = (["h1", "h2", "h3", "h4"] as const)[b.level - 1]!
        return <Heading key={key}>{inline(b.children, key)}</Heading>
      }
      case "paragraph":
        return <p key={key}>{inline(b.children, key)}</p>
      case "list": {
        const List = b.ordered ? "ol" : "ul"
        return (
          <List key={key} className={b.ordered ? "list-decimal" : "list-disc"}>
            {b.items.map((item, j) => (
              <li key={`${key}.${j}`}>{inline(item, `${key}.${j}`)}</li>
            ))}
          </List>
        )
      }
      case "quote":
        return <blockquote key={key}>{inline(b.children, key)}</blockquote>
      case "code":
        return (
          <pre key={key}>
            <code>{b.text}</code>
          </pre>
        )
      case "rule":
        return <hr key={key} />
    }
  }
  return (
    <Typeset
      data-slot="knowledge-note-body"
      preset="docs"
      className={cn("max-w-none", className)}
    >
      {blocks.map(block)}
    </Typeset>
  )
}

export { KnowledgeGraph, KnowledgeNoteBody }
export type {
  KnowledgeGraphLabels,
  KnowledgeGraphProps,
  KnowledgeNoteBodyProps,
  WikilinkTarget,
}
export type {
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeNodeKind,
} from "@eve-super-agent/ui/components/knowledge-graph-model"
