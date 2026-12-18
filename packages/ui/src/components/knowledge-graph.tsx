'use client'

// knowledge-graph: a linked notebook's two views.
//   <KnowledgeGraph>     notes, documents and tags as a graph: the whole of it, or the neighbourhood of one note; select,
//                        open, filter by kind, highlight what a search matches, pan and zoom, move with the keyboard.
//   <KnowledgeNoteBody>  a note's markdown with its [[wikilinks]] as links (or as "not written yet" when no note has the
//                        title).
// The data comes in as props (nodes, edges, selection, filters) and everything that happens goes out as events: no
// fetching, no router, no store. Colours, type and radii are the design's tokens; icons are the kit's Icon; links are
// AgentLink. The drawing, the layout and the label placement are in knowledge-graph-model.ts; what an agent reaches
// (the nodes on screen, select, open, clear) is in knowledge-graph-primitive.ts.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createParts } from '@ui-sdk/react/primitive'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { AgentAnchor, AgentExternalLink, AgentLink } from '@eve-super-agent/ui/components/agent-link'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Typeset } from '@eve-super-agent/ui/components/typography'
import {
  adjacency,
  drawnEdges,
  fitExtents,
  idealEdgeLength,
  layoutGraph,
  parseMarkdown,
  placeLabels,
  visibleGraph,
  type Block,
  type Inline,
  type KnowledgeGraphEdge,
  type KnowledgeGraphNode,
  type KnowledgeNodeKind,
  type LabelRequest,
  type DrawnEdge,
  type LabelSlot,
  type PlacedLabel,
  type Point,
  type Rect,
} from '@eve-super-agent/ui/components/knowledge-graph-model'
import { knowledgeGraph } from '@eve-super-agent/ui/components/knowledge-graph-primitive'

const parts = createParts(knowledgeGraph, { root: 'div' })

type KnowledgeGraphLabels = {
  zoomIn: string
  zoomOut: string
  fit: string
  kinds: Record<KnowledgeNodeKind, string>
  stale: string
  draft: string
  selected: string
  /** How many lines leave a node, for screen readers ("3 links"). */
  links: (count: number) => string
  /** How the keyboard moves through the graph, read when it gets the focus. */
  keys: string
  /** The zoom keys, added to `keys` where the graph zooms. */
  zoomKeys: string
}

const DEFAULT_LABELS: KnowledgeGraphLabels = {
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit to view',
  kinds: { note: 'note', document: 'document', tag: 'tag' },
  stale: 'sources changed',
  draft: 'draft',
  selected: 'selected',
  links: (count) => (count === 1 ? '1 link' : `${count} links`),
  keys: 'Arrow keys move between nodes. Enter opens, Space selects, Escape clears the selection.',
  zoomKeys: 'Plus and minus zoom, 0 fits the graph.',
}

type KnowledgeGraphProps = {
  nodes: KnowledgeGraphNode[]
  edges: KnowledgeGraphEdge[]
  /** The node shown as chosen; its neighbours stay bright and the rest fade. */
  selectedId?: string | null
  /** A click, or Space on a focused node. */
  onSelect?: (id: string) => void
  /** A click on the empty graph, or Escape: nothing chosen any more. */
  onDeselect?: () => void
  /** A double click, or Enter on a focused node: open the note or document. */
  onOpen?: (id: string) => void
  /** Show only the neighbourhood of this node, `depth` steps out (a note's local graph). */
  focusId?: string | null
  depth?: number
  /** Kinds to show; all when omitted. */
  kinds?: KnowledgeNodeKind[]
  /** Nodes whose label contains these words stay lit and named; the rest fade (a search in the graph). */
  query?: string
  /** `full`: a page of its own, with pan, zoom and controls. `local`: a small panel beside a note, still. */
  variant?: 'full' | 'local'
  /**
   * Which labels show: `auto` (the node in hand and its neighbours, matches, hubs, everything in a small graph or
   * zoomed in, as long as it fits without covering another), `all`, or `none`.
   */
  labels?: 'auto' | 'all' | 'none'
  /** A key to the shapes and rings in the graph, at its bottom left. Shown in a `full` graph unless set to false. */
  legend?: boolean
  /** Words for the controls and for screen readers, in the page's language. */
  text?: Partial<KnowledgeGraphLabels>
  /** What the graph shows, for screen readers ("Graph of 24 notes"). */
  'aria-label': string
  className?: string
}

type View = { k: number; x: number; y: number }

const FITTED: View = { k: 1, x: 0, y: 0 }
const ZOOM_MIN = 0.3
const ZOOM_MAX = 6
/** Every label of a large graph shows from this zoom (as long as it fits). */
const ZOOM_ALL_LABELS = 1.5
/** A graph this small names every node that finds room. */
const SMALL_GRAPH = 24
/** A label's line box; its text is the design's caption. */
const LABEL_HEIGHT = 16
/** Room either side of a label's words for the halo that lifts them off the lines. */
const LABEL_PAD = 3
const LABEL_MAX = 28
/** The controls' and the key's corners, kept free of labels. */
const CORNER_INSET = 8
const CONTROL_SIZE = 32
const CONTROL_GAP = 4
/** The dots behind a whole graph, this far apart at the fitted zoom; they double or halve to stay between 1 and 2 of it. */
const GRID_STEP = 20
/** The zoom buttons look like the Map's: floating over the drawing on the popover's surface. */
const CONTROL_LOOK =
  'bg-popover shadow-popup not-data-disabled:hover:border-foreground not-data-disabled:hover:bg-foreground not-data-disabled:hover:text-(--background)'

function nodeRadius(kind: KnowledgeNodeKind, degree: number, variant: 'full' | 'local', dense: boolean) {
  const base = variant === 'local' ? 3.5 : dense ? 3.5 : 4.5
  const grow = Math.min(variant === 'local' ? 3 : 6, Math.sqrt(degree) * (variant === 'local' ? 1 : 1.6))
  return kind === 'tag' ? base + Math.min(grow, 1.5) : base + grow
}

function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function shorten(label: string) {
  return label.length > LABEL_MAX ? `${label.slice(0, LABEL_MAX - 1).trimEnd()}…` : label
}

// Label widths: measured with the page's own font (the design's caption) once it has loaded, guessed before (on the
// server and in the first paint), so the two renders agree and the guess is replaced a moment later. `font` is a CSS
// font shorthand: weight, size, family.
let measureContext: CanvasRenderingContext2D | null | undefined
const measured = new Map<string, number>()
function textWidth(text: string, font: string | null) {
  const guess = text.length * 6.7
  if (!font || typeof document === 'undefined') return guess
  const key = `${font}|${text}`
  const known = measured.get(key)
  if (known !== undefined) return known
  measureContext ??= document.createElement('canvas').getContext('2d')
  if (!measureContext) return guess
  measureContext.font = font
  const width = measureContext.measureText(text).width
  measured.set(key, width)
  return width
}

function reducedMotion(element: Element | null) {
  return (
    typeof matchMedia !== 'undefined' &&
    (matchMedia('(prefers-reduced-motion: reduce)').matches || element?.closest("[data-motion='reduce']") != null)
  )
}

// The layout is a simulation: a last-digit difference in floating point between the server and a browser (or between
// two browsers) grows into another picture. So it is drawn in the browser only, never sent from the server.
const noSubscription = () => () => {}
const useInBrowser = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  )

const ARROWS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}

type Light = { active: string | null; lit: Set<string> | null }

/** The node in hand and its neighbours. */
function lightOf(near: Map<string, Set<string>>, id: string | null): Light {
  return {
    active: id,
    lit: id ? new Set([id, ...(near.get(id) ?? [])]) : null,
  }
}

/** What stands out: the lit neighbourhood, the chosen node, the page a local graph is about, the search's matches. */
type Emphasis = {
  light: Light
  selectedId: string | null
  focusId: string | null
  matched: Set<string> | null
}

// The chosen node and the page a local graph is about never fade: they are where the reader stands.
function isFaded(e: Emphasis, id: string) {
  return id !== e.selectedId && id !== e.focusId && (e.light.lit ? !e.light.lit.has(id) : e.matched ? !e.matched.has(id) : false)
}

function isEdgeOn(e: Emphasis, source: string, target: string) {
  return e.light.lit
    ? source === e.light.active || target === e.light.active
    : e.matched
      ? e.matched.has(source) && e.matched.has(target)
      : true
}

function isNamed(e: Emphasis, id: string) {
  return (
    id === e.light.active || id === e.selectedId || id === e.focusId || (e.light.lit?.has(id) ?? false) || (e.matched?.has(id) ?? false)
  )
}

function labelTextOf(e: Emphasis, node: KnowledgeGraphNode) {
  return node.id === e.light.active || node.id === e.selectedId ? node.label : shorten(node.label)
}

type Fit = { scale: number; x: number; y: number }

function toScreen(p: Point | undefined, fit: Fit, view: View): Point {
  const at = p ?? { x: 0, y: 0 }
  return {
    x: (at.x * fit.scale + fit.x) * view.k + view.x,
    y: (at.y * fit.scale + fit.y) * view.k + view.y,
  }
}

type LabelInput = {
  nodes: KnowledgeGraphNode[]
  lines: DrawnEdge[]
  positions: Map<string, Point>
  fit: Fit
  view: View
  size: { width: number; height: number }
  radius: Map<string, number>
  near: Map<string, Set<string>>
  labels: 'auto' | 'all' | 'none'
  /** Every node may be named: a local graph, a small one, or zoomed in. */
  everyone: boolean
  hubDegree: number
  font: string | null
  /** Where the zoom controls and the key sit, kept free. */
  reserved: Rect[]
}

/** Which labels show and where (see `placeLabels`), for one emphasis. */
function graphLabels(input: LabelInput, e: Emphasis, prefer: Map<string, LabelSlot> | null): PlacedLabel[] {
  const { size, labels } = input
  if (labels === 'none') return []
  const at = (id: string) => toScreen(input.positions.get(id), input.fit, input.view)
  const r = (id: string) => input.radius.get(id) ?? 4
  const degree = (id: string) => input.near.get(id)?.size ?? 0
  const visible = (p: Point) => p.x > -40 && p.y > -40 && p.x < size.width + 40 && p.y < size.height + 40
  const requests: (LabelRequest & { rank: number })[] = []
  for (const node of input.nodes) {
    if (isFaded(e, node.id)) continue
    const p = at(node.id)
    if (!visible(p)) continue
    // The node in hand is always named; its neighbours and the matches are named when they find a free place.
    const force = labels === 'all' || node.id === e.light.active || node.id === e.selectedId || node.id === e.focusId
    const named = isNamed(e, node.id)
    if (!force && !named && !input.everyone && degree(node.id) < input.hubDegree) continue
    const text = labelTextOf(e, node)
    const chosen = node.id === e.selectedId || node.id === e.focusId
    requests.push({
      id: node.id,
      x: p.x,
      y: p.y,
      r: r(node.id) + (chosen ? 6 : 1),
      width: Math.ceil(textWidth(text, input.font)) + LABEL_PAD * 2,
      height: LABEL_HEIGHT,
      force,
      prefer: prefer?.get(node.id),
      rank: node.id === e.light.active ? 0 : chosen ? 1 : e.light.lit?.has(node.id) ? 2 : e.matched?.has(node.id) ? 3 : 4,
    })
  }
  requests.sort((a, b) => a.rank - b.rank || degree(b.id) - degree(a.id) || a.id.localeCompare(b.id))
  const obstacles = {
    nodes: input.nodes.filter((node) => !isFaded(e, node.id)).map((node) => ({ id: node.id, ...at(node.id), r: r(node.id) })),
    segments: input.lines
      .filter((line) => isEdgeOn(e, line.source, line.target))
      .map((line) => {
        const a = at(line.source)
        const b = at(line.target)
        return [a.x, a.y, b.x, b.y] as [number, number, number, number]
      }),
  }
  return placeLabels(requests, obstacles, size, { reserved: input.reserved })
}

/** Where the zoom controls sit: a column of three in the bottom right corner. */
function controlsRect(size: { width: number; height: number }): Rect {
  const height = CONTROL_SIZE * 3 + CONTROL_GAP * 2
  return { x: size.width - CORNER_INSET - CONTROL_SIZE, y: size.height - CORNER_INSET - height, width: CONTROL_SIZE, height }
}

type KeyItem = KnowledgeNodeKind | 'stale' | 'draft'

// The key's marks are the graph's own shapes, at the size of a small node.
function KeyMark({ item }: { item: KeyItem }) {
  return (
    <svg aria-hidden="true" viewBox="-7 -7 14 14" className="size-3.5 flex-none overflow-visible">
      {item === 'document' ? (
        <rect x={-4} y={-4} width={8} height={8} rx={1.5} className="fill-(--info)" />
      ) : item === 'tag' ? (
        <rect x={-3.6} y={-3.6} width={7.2} height={7.2} rx={1} transform="rotate(45)" className="fill-(--violet)" />
      ) : item === 'stale' ? (
        <>
          <circle r={3.5} className="fill-(--muted-foreground)" />
          <circle r={6} className="fill-none stroke-(--warning) stroke-[1.5]" />
        </>
      ) : item === 'draft' ? (
        <>
          <circle r={3.5} className="fill-(--muted-foreground)" />
          <circle r={6} strokeDasharray="2 2" className="fill-none stroke-(--muted-foreground) stroke-1" />
        </>
      ) : (
        <circle r={4} className="fill-(--muted-foreground)" />
      )}
    </svg>
  )
}

function KnowledgeGraph({
  nodes,
  edges,
  selectedId = null,
  onSelect,
  onDeselect,
  onOpen,
  focusId = null,
  depth = 1,
  kinds,
  query = '',
  variant = 'full',
  labels = 'auto',
  legend,
  text,
  className,
  'aria-label': ariaLabel,
}: KnowledgeGraphProps) {
  const t = {
    ...DEFAULT_LABELS,
    ...text,
    kinds: { ...DEFAULT_LABELS.kinds, ...text?.kinds },
  }
  const titleId = useId()
  const hintId = useId()
  const frame = useRef<HTMLDivElement>(null)
  const nodeRefs = useRef(new Map<string, SVGGElement>())
  const keyRef = useRef<HTMLDivElement>(null)
  // The key's size on screen, kept free of labels and of the drawing.
  const [keyBox, setKeyBox] = useState({ width: 0, height: 0 })
  const [size, setSize] = useState({
    width: variant === 'local' ? 320 : 720,
    height: variant === 'local' ? 200 : 480,
  })
  // The font labels are measured with; null until it has loaded.
  const [font, setFont] = useState<string | null>(null)
  // The pan and zoom belong to one graph: a new graph or filter starts fitted again.
  const [viewOf, setViewOf] = useState<{ graph: unknown; view: View }>({
    graph: null,
    view: FITTED,
  })
  const [hovered, setHovered] = useState<string | null>(null)
  // The node the keyboard is on (only when it got there by keyboard: a click does not light a node for good).
  const [keyFocus, setKeyFocus] = useState<string | null>(null)
  const [tabStop, setTabStop] = useState<string | null>(null)
  const gesture = useRef<
    { kind: 'pan'; x: number; y: number; view: View; moved: boolean } | { kind: 'pinch'; distance: number; mid: Point; view: View } | null
  >(null)
  const pointers = useRef(new Map<number, Point>())
  const animation = useRef(0)
  const interactive = variant === 'full'
  const drawn = useInBrowser()

  const shown = useMemo(() => visibleGraph(nodes, edges, { kinds, focus: focusId, depth }), [nodes, edges, kinds, focusId, depth])
  const lines = useMemo(() => drawnEdges(shown.edges), [shown.edges])
  const near = useMemo(() => adjacency(shown.edges), [shown.edges])
  const degreeOf = (id: string) => near.get(id)?.size ?? 0
  // The layout follows the frame's shape in four steps (very wide, wide, square, tall), so resizing does not reshuffle it.
  const ratio = size.width / size.height
  const shape = ratio < 0.8 ? 0.62 : ratio > 1.9 ? 2.2 : ratio > 1.25 ? 1.5 : 1
  const positions = useMemo(
    () =>
      drawn
        ? layoutGraph(shown.nodes, shown.edges, {
            focus: focusId,
            aspect: shape,
          })
        : new Map<string, Point>(),
    [shown, focusId, shape, drawn],
  )
  const dense = shown.nodes.length > 150
  const radius = useMemo(() => {
    const out = new Map<string, number>()
    for (const node of shown.nodes) out.set(node.id, nodeRadius(node.kind ?? 'note', near.get(node.id)?.size ?? 0, variant, dense))
    return out
  }, [shown.nodes, near, variant, dense])
  const r = (id: string) => radius.get(id) ?? 4

  const view = viewOf.graph === shown ? viewOf.view : FITTED
  // Gestures and glides start from the view on screen; kept in a ref for the event handlers.
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })
  const setView = (next: View | ((v: View) => View)) =>
    setViewOf((current) => {
      const base = current.graph === shown ? current.view : FITTED
      return {
        graph: shown,
        view: typeof next === 'function' ? next(base) : next,
      }
    })

  const hubDegree = useMemo(() => {
    const degrees = shown.nodes.map((n) => near.get(n.id)?.size ?? 0).sort((a, b) => b - a)
    return Math.max(3, degrees[Math.floor(degrees.length * 0.15)] ?? 3)
  }, [shown.nodes, near])
  // A small graph names every node that finds room. In a frame wider than a phone the drawing also makes room for
  // every name; in a phone-narrow one the drawing keeps the room, and the names that do not fit show when lit or
  // zoomed in.
  const small = shown.nodes.length <= SMALL_GRAPH
  const roomForAll = small && size.width >= 480

  const fit = useMemo(() => {
    // Each node brings the room its shape and, when it is named at rest, its label below take on screen: the graph
    // is as large as it can be with all of that inside the frame.
    const local = variant === 'local'
    const extents = shown.nodes.map((node) => {
      const p = positions.get(node.id) ?? { x: 0, y: 0 }
      const radiusOf = (radius.get(node.id) ?? 4) + 4
      const named =
        labels === 'all' ||
        (labels === 'auto' &&
          (local || roomForAll || node.id === selectedId || node.id === focusId || (near.get(node.id)?.size ?? 0) >= hubDegree))
      const half = named ? Math.max(radiusOf, (textWidth(shorten(node.label), font) + LABEL_PAD * 2) / 2) : radiusOf
      return {
        ...p,
        left: half,
        right: half,
        top: radiusOf,
        bottom: named ? radiusOf + 4 + LABEL_HEIGHT : radiusOf,
      }
    })
    // The drawing stays above the key.
    const fitted = fitExtents(
      extents,
      size.width,
      size.height - (keyBox.height ? keyBox.height + CORNER_INSET : 0),
      local ? 12 : 24,
      // Two or three nodes are not stretched across the frame: a link stays about as long as in a full one.
      (local ? 120 : 190) / idealEdgeLength(shown.nodes.length),
    )
    return fitted
  }, [positions, size, variant, shown.nodes, font, radius, labels, roomForAll, selectedId, focusId, near, hubDegree, keyBox.height])

  const at = (id: string, v: View = view): Point => toScreen(positions.get(id), fit, v)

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

  // Measure labels with the real font once it is there.
  useEffect(() => {
    let live = true
    const element = frame.current
    if (!element) return
    const read = () => {
      if (!live) return
      measured.clear()
      const style = getComputedStyle(element)
      const caption = parseFloat(style.getPropertyValue('--text-caption')) || 12
      setFont(`${style.fontWeight || 400} ${caption}px ${style.fontFamily || 'sans-serif'}`)
    }
    if (document.fonts?.ready) void document.fonts.ready.then(read)
    else read()
    return () => {
      live = false
    }
  }, [])

  useEffect(() => () => cancelAnimationFrame(animation.current), [])

  // The key's size follows its words and the frame's width.
  const keyItems = useMemo(() => {
    const kindsShown = new Set(shown.nodes.map((node) => node.kind ?? 'note'))
    const items: KeyItem[] = (['note', 'document', 'tag'] as const).filter((kind) => kindsShown.has(kind))
    if (shown.nodes.some((node) => node.status === 'stale')) items.push('stale')
    if (shown.nodes.some((node) => node.status === 'draft')) items.push('draft')
    return items
  }, [shown.nodes])
  const showKey = (legend ?? variant === 'full') && keyItems.length > 1
  useEffect(() => {
    const element = keyRef.current
    if (!element) {
      setKeyBox((box) => (box.width || box.height ? { width: 0, height: 0 } : box))
      return
    }
    const observer = new ResizeObserver(() =>
      setKeyBox({
        width: Math.ceil(element.offsetWidth),
        height: Math.ceil(element.offsetHeight),
      }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [showKey])

  const clampZoom = (k: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k))

  /** Moves the view to `target`, gliding for 200ms unless motion is reduced. */
  const glideTo = (target: View) => {
    cancelAnimationFrame(animation.current)
    if (reducedMotion(frame.current)) {
      setView(target)
      return
    }
    const from = viewRef.current
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const p = Math.min(1, (now - start) / 200)
      const e = 1 - (1 - p) ** 3
      setView({
        k: from.k + (target.k - from.k) * e,
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
      })
      if (p < 1) animation.current = requestAnimationFrame(step)
    }
    animation.current = requestAnimationFrame(step)
  }

  const zoomed = (v: View, factor: number, cx: number, cy: number): View => {
    const k = clampZoom(v.k * factor)
    const ratio = k / v.k
    return { k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio }
  }

  const zoomBy = (factor: number) => glideTo(zoomed(viewRef.current, factor, size.width / 2, size.height / 2))

  // Wheel zoom needs a listener that can stop the page from scrolling.
  useEffect(() => {
    const element = frame.current
    if (!element || !interactive) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      cancelAnimationFrame(animation.current)
      const box = element.getBoundingClientRect()
      // A trackpad pinch arrives as a wheel with ctrlKey and small steps: it gets more zoom per step.
      const speed = event.ctrlKey ? 0.01 : 0.0015
      setView((v) => zoomed(v, Math.exp(-event.deltaY * speed), event.clientX - box.left, event.clientY - box.top))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  })

  const local = (event: PointerEvent): Point => {
    const box = frame.current?.getBoundingClientRect()
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    }
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!interactive) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    cancelAnimationFrame(animation.current)
    // A mouse has one pointer: whatever an earlier press left behind (released outside the graph) is gone.
    if (event.pointerType === 'mouse') pointers.current.clear()
    pointers.current.set(event.pointerId, local(event))
    const onNode = (event.target as Element).closest('[data-node]')
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point]
      gesture.current = {
        kind: 'pinch',
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view: viewRef.current,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    } else if (pointers.current.size === 1 && !onNode) {
      const p = local(event)
      gesture.current = {
        kind: 'pan',
        x: p.x,
        y: p.y,
        view: viewRef.current,
        moved: false,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    const p = local(event)
    pointers.current.set(event.pointerId, p)
    const g = gesture.current
    if (!g) return
    if (g.kind === 'pan') {
      if (Math.hypot(p.x - g.x, p.y - g.y) > 3) g.moved = true
      if (g.moved) setView({ ...g.view, x: g.view.x + p.x - g.x, y: g.view.y + p.y - g.y })
      return
    }
    const [a, b] = [...pointers.current.values()] as [Point, Point]
    if (!a || !b) return
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const scaled = zoomed(g.view, Math.hypot(a.x - b.x, a.y - b.y) / g.distance, g.mid.x, g.mid.y)
    setView({
      ...scaled,
      x: scaled.x + mid.x - g.mid.x,
      y: scaled.y + mid.y - g.mid.y,
    })
  }
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId)
    const g = gesture.current
    if (g?.kind === 'pan' && !g.moved && event.type === 'pointerup')
      // A click on the empty graph: nothing chosen any more.
      onDeselect?.()
    if (!pointers.current.size || g?.kind === 'pinch') gesture.current = null
  }

  // --- What is lit --------------------------------------------------------------------------------------------------

  const ids = useMemo(() => new Set(shown.nodes.map((n) => n.id)), [shown])
  const inHand = (id: string | null) => (id && ids.has(id) ? id : null)
  // At rest the chosen node is lit; under the pointer or the keyboard, the node there.
  const restId = inHand(selectedId)
  const active = inHand(hovered) ?? inHand(keyFocus) ?? restId
  const matched = useMemo(() => {
    const terms = words(query)
    if (!terms.length) return null
    return new Set(shown.nodes.filter((node) => terms.every((term) => node.label.toLowerCase().includes(term))).map((node) => node.id))
  }, [shown.nodes, query])
  const emphasis = useMemo<Emphasis>(
    () => ({ light: lightOf(near, active), selectedId, focusId, matched }),
    [near, active, selectedId, focusId, matched],
  )
  const restEmphasis = useMemo<Emphasis>(
    () => ({ light: lightOf(near, restId), selectedId, focusId, matched }),
    [near, restId, selectedId, focusId, matched],
  )
  const lit = emphasis.light.lit
  const faded = (id: string) => isFaded(emphasis, id)
  const named = (id: string) => isNamed(emphasis, id)

  // --- Labels --------------------------------------------------------------------------------------------------------

  const labelInput = useMemo<LabelInput>(
    () => ({
      nodes: drawn ? shown.nodes : [],
      lines,
      positions,
      fit,
      view,
      size,
      radius,
      near,
      labels,
      everyone: variant === 'local' || small || view.k >= ZOOM_ALL_LABELS,
      hubDegree,
      font,
      reserved: [
        ...(interactive ? [controlsRect(size)] : []),
        ...(keyBox.height
          ? [{ x: CORNER_INSET, y: size.height - CORNER_INSET - keyBox.height, width: keyBox.width, height: keyBox.height }]
          : []),
      ],
    }),
    [drawn, shown.nodes, lines, positions, fit, view, size, radius, near, labels, variant, small, hubDegree, font, interactive, keyBox],
  )
  // The labels at rest (the chosen node lit), then, while the pointer or the keyboard lights another node, the same
  // places kept where they are still free: labels do not jump about as the light moves.
  const atRest = useMemo(() => graphLabels(labelInput, restEmphasis, null), [labelInput, restEmphasis])
  const placed = useMemo(
    () => (active === restId ? atRest : graphLabels(labelInput, emphasis, new Map(atRest.map((label) => [label.id, label.slot])))),
    [active, restId, atRest, labelInput, emphasis],
  )

  // --- Keyboard ------------------------------------------------------------------------------------------------------

  const hub = useMemo(
    () =>
      [...shown.nodes].sort((a, b) => (near.get(b.id)?.size ?? 0) - (near.get(a.id)?.size ?? 0) || a.label.localeCompare(b.label))[0]?.id ??
      null,
    [shown.nodes, near],
  )
  const entry = inHand(tabStop) ?? inHand(selectedId) ?? inHand(focusId) ?? hub

  /** Pans just enough to bring a node inside the frame. */
  const reveal = (id: string) => {
    const p = at(id, viewRef.current)
    const margin = 48
    const dx = p.x < margin ? margin - p.x : p.x > size.width - margin ? size.width - margin - p.x : 0
    const dy = p.y < margin ? margin - p.y : p.y > size.height - margin ? size.height - margin - p.y : 0
    if (dx || dy)
      glideTo({
        ...viewRef.current,
        x: viewRef.current.x + dx,
        y: viewRef.current.y + dy,
      })
  }

  const moveFocus = (id: string) => {
    setTabStop(id)
    nodeRefs.current.get(id)?.focus()
    if (interactive) reveal(id)
  }

  /** The nearest node in the arrow's direction: close and straight ahead beats far or sideways. */
  const nextNode = (from: string, direction: Point) => {
    const origin = positions.get(from)
    if (!origin) return null
    let best: { id: string; score: number } | null = null
    for (const node of shown.nodes) {
      if (node.id === from) continue
      const p = positions.get(node.id)
      if (!p) continue
      const dx = p.x - origin.x
      const dy = p.y - origin.y
      const distance = Math.hypot(dx, dy)
      if (!distance) continue
      const cos = (dx * direction.x + dy * direction.y) / distance
      if (cos < 0.34) continue
      const score = distance * (1 + 2.5 * (1 - cos))
      if (!best || score < best.score) best = { id: node.id, score }
    }
    return best?.id ?? null
  }

  const onNodeKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const next = nextNode(id, arrow)
      if (next) moveFocus(next)
      return
    }
    switch (event.key) {
      case 'Enter':
        event.preventDefault()
        onOpen?.(id)
        return
      case ' ':
        event.preventDefault()
        onSelect?.(id)
        return
      case 'Escape':
        if (selectedId) {
          event.preventDefault()
          onDeselect?.()
        }
        return
      case 'Home':
        event.preventDefault()
        if (hub) moveFocus(inHand(focusId) ?? hub)
        return
    }
    if (!interactive) return
    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      zoomBy(1.3)
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      zoomBy(1 / 1.3)
    } else if (event.key === '0') {
      event.preventDefault()
      glideTo(FITTED)
    }
  }

  const describe = (node: KnowledgeGraphNode) =>
    [
      node.label,
      t.kinds[node.kind ?? 'note'],
      t.links(degreeOf(node.id)),
      node.status === 'stale' ? t.stale : node.status === 'draft' ? t.draft : null,
    ]
      .filter(Boolean)
      .join(', ')

  // --- Drawing -------------------------------------------------------------------------------------------------------

  // Lines are quieter the more there are, so a dense graph stays a shape and not a scribble.
  const edgeOpacity = lines.length > 200 ? 0.3 : lines.length > 60 ? 0.42 : 0.55
  // The lit lines last, so they cross over the quiet ones.
  const ordered = useMemo(() => {
    if (!drawn) return []
    const strong = (line: DrawnEdge) => Number(emphasis.light.lit !== null && isEdgeOn(emphasis, line.source, line.target))
    return [...lines].sort((a, b) => strong(a) - strong(b))
  }, [drawn, lines, emphasis])
  const byId = useMemo(() => new Map(shown.nodes.map((n) => [n.id, n])), [shown.nodes])
  // The dots behind a whole graph move and scale with it, doubling or halving so they keep one density.
  let gridStep = GRID_STEP * view.k
  while (gridStep < GRID_STEP) gridStep *= 2
  while (gridStep >= GRID_STEP * 2) gridStep /= 2
  const gridId = `${titleId}-grid`

  return (
    <parts.Root
      ref={frame}
      aria-labelledby={titleId}
      nodes={shown.nodes}
      edges={shown.edges}
      selectedId={selectedId}
      onSelect={onSelect}
      onOpen={onOpen}
      onDeselect={onDeselect}
      data-variant={variant}
      className={cn(
        // The graph is drawn on a surface of its own, like the Map: its labels' halo is that surface's colour.
        'relative isolate min-h-0 w-full overflow-hidden rounded-surface border border-border-muted bg-(--card) select-none [--graph-surface:var(--card)]',
        variant === 'full' ? 'h-full min-h-80 touch-none' : 'h-50',
        className,
      )}
    >
      <svg
        role="group"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        className={cn('block size-full', interactive && 'cursor-grab active:cursor-grabbing')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <title id={titleId}>{ariaLabel}</title>
        <desc id={hintId}>{interactive ? `${t.keys} ${t.zoomKeys}` : t.keys}</desc>
        {interactive && (
          <g aria-hidden="true">
            <defs>
              <pattern
                id={gridId}
                patternUnits="userSpaceOnUse"
                width={gridStep}
                height={gridStep}
                x={view.x - gridStep / 2}
                y={view.y - gridStep / 2}
              >
                <circle cx={gridStep / 2} cy={gridStep / 2} r={1} className="fill-(--halo)" />
              </pattern>
            </defs>
            <rect width={size.width} height={size.height} fill={`url(#${gridId})`} />
          </g>
        )}
        <g aria-hidden="true" fill="none" strokeLinecap="round">
          {ordered.map((line) => {
            const a = at(line.source)
            const b = at(line.target)
            const length = Math.hypot(b.x - a.x, b.y - a.y)
            const ra = r(line.source) + 2
            const rb = r(line.target) + 2
            if (length <= ra + rb) return null
            const ux = (b.x - a.x) / length
            const uy = (b.y - a.y) / length
            const on = isEdgeOn(emphasis, line.source, line.target)
            const strong = on && lit !== null
            return (
              <line
                key={`${line.source}>${line.target}`}
                x1={a.x + ux * ra}
                y1={a.y + uy * ra}
                x2={b.x - ux * rb}
                y2={b.y - uy * rb}
                strokeWidth={strong ? 1.5 : 1}
                strokeDasharray={line.kind === 'link' ? undefined : '3 3'}
                strokeOpacity={strong ? 0.8 : on ? edgeOpacity : 0.14}
                className={cn(
                  'transition-[stroke,stroke-opacity] duration-(--duration) ease-(--ease) motion-reduce:transition-none',
                  strong ? 'stroke-(--foreground)' : 'stroke-(--muted-foreground)',
                )}
              />
            )
          })}
        </g>
        {(drawn ? shown.nodes : []).map((node) => {
          const p = at(node.id)
          const kind = node.kind ?? 'note'
          const degree = degreeOf(node.id)
          const radiusOf = r(node.id)
          const chosen = node.id === selectedId || node.id === focusId
          const status = node.status === 'stale' || node.status === 'draft'
          const statusRing = radiusOf + 3
          // The chosen node wears a thin ring of the text colour, apart from the shape; the keyboard's ring is the
          // design's focus ring, further out, so the two never look alike.
          const chosenRing = (status ? statusRing : radiusOf) + 3.5
          const focusRing = (chosen ? chosenRing : status ? statusRing : radiusOf) + 3.5
          const loose = degree === 0 && kind === 'note'
          // A note is quiet until it is lit, chosen or matched; documents and tags keep their colour.
          const fill =
            kind === 'document'
              ? 'fill-(--info)'
              : kind === 'tag'
                ? 'fill-(--violet)'
                : loose
                  ? 'fill-(--graph-surface)'
                  : named(node.id)
                    ? 'fill-(--foreground)'
                    : 'fill-(--muted-foreground)'
          // A rim in the surface's colour detaches the shape from the lines that reach it.
          const rim = loose ? 'stroke-(--muted-foreground) stroke-[1.5]' : 'stroke-(--graph-surface) stroke-2 [paint-order:stroke]'
          return (
            <g
              key={node.id}
              ref={(element) => {
                if (element) nodeRefs.current.set(node.id, element)
                else nodeRefs.current.delete(node.id)
              }}
              data-node={node.id}
              role="button"
              tabIndex={node.id === entry ? 0 : -1}
              aria-label={describe(node)}
              aria-pressed={node.id === selectedId}
              transform={`translate(${p.x} ${p.y})`}
              className={cn(
                'group/node cursor-pointer transition-opacity duration-(--duration) ease-(--ease) outline-none motion-reduce:transition-none',
                faded(node.id) && 'opacity-25',
              )}
              onClick={() => onSelect?.(node.id)}
              onDoubleClick={() => onOpen?.(node.id)}
              onKeyDown={(event) => onNodeKey(event, node.id)}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setHovered(node.id)
              }}
              onPointerLeave={() => setHovered((h) => (h === node.id ? null : h))}
              onFocus={(event) => {
                setTabStop(node.id)
                if (event.currentTarget.matches(':focus-visible')) setKeyFocus(node.id)
              }}
              onBlur={() => setKeyFocus((f) => (f === node.id ? null : f))}
            >
              {/* A larger target than the shape, for a finger. */}
              <circle r={Math.max(radiusOf + 8, 14)} className="fill-transparent" />
              <circle r={focusRing} className="fill-none stroke-(--ring) stroke-2 opacity-0 group-focus-visible/node:opacity-100" />
              {/* Under the pointer the node grows, its rings with it. */}
              <g className="transition-[scale,fill] duration-(--duration) ease-(--ease) group-hover/node:scale-[1.2] motion-reduce:transition-none">
                {chosen && <circle r={chosenRing} className="fill-none stroke-(--foreground) stroke-[1.5]" />}
                {node.status === 'stale' && <circle r={statusRing} className="fill-none stroke-(--warning) stroke-[1.5]" />}
                {node.status === 'draft' && (
                  <circle r={statusRing} strokeDasharray="2 2" className="fill-none stroke-(--muted-foreground) stroke-1" />
                )}
                {kind === 'document' ? (
                  <rect
                    x={-radiusOf * 0.85}
                    y={-radiusOf * 0.85}
                    width={radiusOf * 1.7}
                    height={radiusOf * 1.7}
                    rx={radiusOf * 0.35}
                    className={cn(fill, rim)}
                  />
                ) : kind === 'tag' ? (
                  <rect
                    x={-radiusOf * 0.78}
                    y={-radiusOf * 0.78}
                    width={radiusOf * 1.56}
                    height={radiusOf * 1.56}
                    rx={radiusOf * 0.2}
                    transform="rotate(45)"
                    className={cn(fill, rim)}
                  />
                ) : (
                  <circle
                    r={loose ? radiusOf - 0.75 : radiusOf}
                    className={cn(fill, rim, 'transition-[fill] duration-(--duration) ease-(--ease)')}
                  />
                )}
              </g>
            </g>
          )
        })}
        {/* Labels over everything, the most important last (on top). Each is lifted off the lines under it by a halo of
            the surface's colour around its letters, not by a box. All of one weight: what is lit is in the text colour,
            the rest in the quiet one. Hidden from screen readers: each node already says its name. */}
        <g aria-hidden="true" className="pointer-events-none text-caption">
          {[...placed].reverse().map((label) => {
            const node = byId.get(label.id)
            if (!node) return null
            return (
              <text
                key={label.id}
                x={label.x + label.width / 2}
                y={label.y + label.height / 2}
                dy="0.35em"
                textAnchor="middle"
                strokeWidth={LABEL_PAD + 1}
                strokeLinejoin="round"
                className={cn(
                  'animate-in duration-[calc(160ms*var(--motion-speed))] fade-in-0 motion-reduce:animate-none',
                  'stroke-(--graph-surface) [paint-order:stroke]',
                  named(label.id) ? 'fill-(--foreground)' : 'fill-(--muted-foreground)',
                )}
              >
                {labelTextOf(emphasis, node)}
              </text>
            )
          })}
        </g>
      </svg>
      {showKey && (
        <div
          ref={keyRef}
          data-slot="knowledge-graph-key"
          aria-hidden="true"
          className="pointer-events-none absolute start-2 bottom-2 flex max-w-[calc(100%-3.5rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-(--radius-sm) bg-(--graph-surface) px-2 py-1 text-caption text-muted-foreground"
        >
          {keyItems.map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <KeyMark item={item} />
              <span className="first-letter:uppercase">{item === 'stale' ? t.stale : item === 'draft' ? t.draft : t.kinds[item]}</span>
            </span>
          ))}
        </div>
      )}
      {interactive && (
        <div data-slot="knowledge-graph-controls" className="absolute end-2 bottom-2 grid gap-1">
          <Button variant="outline" size="icon-sm" className={CONTROL_LOOK} aria-label={t.zoomIn} onClick={() => zoomBy(1.3)}>
            <Icon name="plus" />
          </Button>
          <Button variant="outline" size="icon-sm" className={CONTROL_LOOK} aria-label={t.zoomOut} onClick={() => zoomBy(1 / 1.3)}>
            <Icon name="minus" />
          </Button>
          <Button variant="outline" size="icon-sm" className={CONTROL_LOOK} aria-label={t.fit} onClick={() => glideTo(FITTED)}>
            <Icon name="maximize" />
          </Button>
        </div>
      )}
    </parts.Root>
  )
}

// --- The note ----------------------------------------------------------------------------------------------------------

type WikilinkTarget = { href: string } | null

type KnowledgeNoteBodyProps = {
  /** The note's markdown. */
  source: string
  /** Where a [[Title]] goes, or null while no note has that title (drawn as "not written yet"). */
  resolve?: (title: string) => WikilinkTarget
  /**
   * Draws a resolved link: pass the app's own link component (Next's Link) so navigation stays in the app. Draw it
   * `variant="bare"`: the note's prose gives every link its colour and underline at the size of the words around it.
   */
  renderLink?: (link: { href: string; title: string; children: ReactNode }) => ReactNode
  /** The words a missing link's tooltip says. */
  missingLabel?: string
  className?: string
}

const MISSING_CLASS = 'text-muted-foreground underline decoration-dashed decoration-(--border) underline-offset-[0.2em]'

function KnowledgeNoteBody({ source, resolve, renderLink, missingLabel = 'Not written yet', className }: KnowledgeNoteBodyProps) {
  const blocks = useMemo(() => parseMarkdown(source), [source])
  const inline = (items: Inline[], key: string): ReactNode[] =>
    items.map((item, i) => {
      const k = `${key}.${i}`
      switch (item.type) {
        case 'text':
          return item.text
        case 'code':
          return <code key={k}>{item.text}</code>
        case 'strong':
          return <strong key={k}>{inline(item.children, k)}</strong>
        case 'em':
          return <em key={k}>{inline(item.children, k)}</em>
        case 'link':
          return item.href.startsWith('http') ? (
            <AgentExternalLink key={k} variant="bare" href={item.href}>
              {inline(item.children, k)}
            </AgentExternalLink>
          ) : (
            <AgentAnchor key={k} variant="bare" href={item.href}>
              {inline(item.children, k)}
            </AgentAnchor>
          )
        case 'wikilink': {
          const target = resolve?.(item.title) ?? null
          if (!target)
            return (
              <span key={k} data-slot="wikilink" data-missing="" title={missingLabel} className={MISSING_CLASS}>
                {item.label}
              </span>
            )
          return renderLink ? (
            <span key={k} data-slot="wikilink">
              {renderLink({
                href: target.href,
                title: item.title,
                children: item.label,
              })}
            </span>
          ) : (
            <AgentLink key={k} data-slot="wikilink" variant="bare" href={target.href}>
              {item.label}
            </AgentLink>
          )
        }
      }
    })
  const block = (b: Block, i: number) => {
    const key = `b${i}`
    switch (b.type) {
      case 'heading': {
        const Heading = (['h1', 'h2', 'h3', 'h4'] as const)[b.level - 1]!
        return <Heading key={key}>{inline(b.children, key)}</Heading>
      }
      case 'paragraph':
        return <p key={key}>{inline(b.children, key)}</p>
      case 'list': {
        const List = b.ordered ? 'ol' : 'ul'
        return (
          <List key={key} className={b.ordered ? 'list-decimal' : 'list-disc'}>
            {b.items.map((item, j) => (
              <li key={`${key}.${j}`}>{inline(item, `${key}.${j}`)}</li>
            ))}
          </List>
        )
      }
      case 'quote':
        return <blockquote key={key}>{inline(b.children, key)}</blockquote>
      case 'code':
        return (
          <pre key={key}>
            <code>{b.text}</code>
          </pre>
        )
      case 'rule':
        return <hr key={key} />
    }
  }
  return (
    <Typeset data-slot="knowledge-note-body" preset="docs" className={cn('max-w-none', className)}>
      {blocks.map(block)}
    </Typeset>
  )
}

export { KnowledgeGraph, KnowledgeNoteBody }
export type { KnowledgeGraphLabels, KnowledgeGraphProps, KnowledgeNoteBodyProps, WikilinkTarget }
export type { KnowledgeGraphEdge, KnowledgeGraphNode, KnowledgeNodeKind } from '@eve-super-agent/ui/components/knowledge-graph-model'
