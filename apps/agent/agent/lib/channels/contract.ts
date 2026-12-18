// What Eve's tools hand a channel to draw (area I), beside the model's own words: the shapes the boards draw, read from a
// tool's input or output. A tool that read documents returns `sources` (I1); one that asks first puts `approval` in its
// input (I2); a coding task returns `code` (the context bar) and `change` (a diff) (I8). The web chat reads the same
// fields, so a tool says it once for every channel. Every field is checked, since a tool's data is whatever it sent.

type Data = Record<string, unknown>
const isRecord = (value: unknown): value is Data =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)
const text = (value: unknown, max = 300): string | null =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max
    ? value.trim()
    : null
const count = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < 1e6
    ? value
    : null
const httpsUrl = (value: unknown): string | null => {
  const url = text(value, 2000)
  if (!url) return null
  try {
    return new URL(url).protocol === "https:" ? url : null
  } catch {
    return null
  }
}

export type Source = { n: number; title: string; where: string; url?: string }

/** The documents a reply read (I1), numbered as the tool numbered them, else in the order they came; each once. */
export function sourcesOf(outputs: readonly unknown[]): Source[] {
  const found = new Map<string, Source>()
  for (const output of outputs) {
    if (!isRecord(output) || !Array.isArray(output.sources)) continue
    for (const item of output.sources.slice(0, 20)) {
      if (!isRecord(item)) continue
      const title = text(item.title, 200)
      const where = text(item.where, 200)
      if (!title || !where) continue
      const url = httpsUrl(item.url)
      const key = url ?? `${title}\n${where}`
      if (found.has(key)) continue
      const n = count(item.n) || found.size + 1
      found.set(key, { n, title, where, ...(url ? { url } : {}) })
    }
  }
  return [...found.values()].sort((a, b) => a.n - b.n).slice(0, 10)
}

export type ApprovalAsk = {
  title: string
  details: { label: string; value: string }[]
  approvers: string
  expiresAt?: string
}

/** What an approval asks (I2): what Eve will do, the facts it checked, who may approve and until when. */
export function approvalOf(input: unknown): ApprovalAsk | null {
  if (!isRecord(input) || !isRecord(input.approval)) return null
  const ask = input.approval
  const title = text(ask.title, 150)
  const approvers = text(ask.approvers, 200)
  if (!title || !approvers || !Array.isArray(ask.details)) return null
  const details = ask.details.slice(0, 10).flatMap((item) => {
    if (!isRecord(item)) return []
    const label = text(item.label, 60)
    const value = text(item.value, 300)
    return label && value ? [{ label, value }] : []
  })
  const expiresAt =
    typeof ask.expiresAt === "string" &&
    Number.isFinite(Date.parse(ask.expiresAt))
      ? ask.expiresAt
      : undefined
  return { title, details, approvers, ...(expiresAt ? { expiresAt } : {}) }
}

export type CodeContext = {
  repo: string
  branch: string
  files: number
  behind: number
  status: "working" | "passing" | "failing"
}

const STATUSES = ["working", "passing", "failing"] as const

/** Where a coding task stands (I8's context bar): the repository, the branch, what it touched, its tests. */
export function codeOf(output: unknown): CodeContext | null {
  if (!isRecord(output) || !isRecord(output.code)) return null
  const code = output.code
  const repo = text(code.repo, 140)
  const branch = text(code.branch, 200)
  const files = count(code.files)
  const behind = count(code.behind) ?? 0
  const status = STATUSES.find((value) => value === code.status)
  if (!repo || !branch || files === null || !status) return null
  return { repo, branch, files, behind, status }
}

export type DiffLine = { kind: "context" | "added" | "removed"; text: string }
export type CodeChange = {
  file: string
  added: number
  removed: number
  lines: DiffLine[]
  fullDiffUrl?: string
}

const KINDS = ["context", "added", "removed"] as const

/** A change Eve made (I8): one file's lines, marked added or removed. */
export function changeOf(output: unknown): CodeChange | null {
  if (!isRecord(output) || !isRecord(output.change)) return null
  const change = output.change
  const file = text(change.file, 300)
  const added = count(change.added)
  const removed = count(change.removed)
  if (
    !file ||
    added === null ||
    removed === null ||
    !Array.isArray(change.lines)
  )
    return null
  const lines = change.lines.slice(0, 80).flatMap((line): DiffLine[] => {
    if (
      !isRecord(line) ||
      typeof line.text !== "string" ||
      line.text.length > 400
    )
      return []
    const kind = KINDS.find((value) => value === line.kind)
    return kind ? [{ kind, text: line.text }] : []
  })
  if (lines.length === 0) return null
  const fullDiffUrl = httpsUrl(change.fullDiffUrl)
  return {
    file,
    added,
    removed,
    lines,
    ...(fullDiffUrl ? { fullDiffUrl } : {}),
  }
}

export type PullRequestSummary = {
  points: string[]
  risk: "low" | "medium" | "high"
  checked: string
}

const RISKS = ["low", "medium", "high"] as const

/** A pull request's summary (I5): what changes, in a few points, the risk, and how Eve checked it. */
export function summaryOf(value: unknown): PullRequestSummary | null {
  if (!isRecord(value) || !isRecord(value.summary)) return null
  const summary = value.summary
  const risk = RISKS.find((level) => level === summary.risk)
  const checked = text(summary.checked, 300)
  if (!risk || !checked || !Array.isArray(summary.points)) return null
  const points = summary.points
    .slice(0, 8)
    .map((point) => text(point, 300))
    .filter((point): point is string => point !== null)
  return points.length > 0 ? { points, risk, checked } : null
}

export type CodeQuote = {
  file: string
  startLine: number
  lines: string[]
  url?: string
}

/** The code an answer rests on (I5): a file, where it starts, its lines, and a link to them. */
export function quoteOf(value: unknown): CodeQuote | null {
  if (!isRecord(value) || !isRecord(value.quote)) return null
  const quote = value.quote
  const file = text(quote.file, 300)
  const startLine = count(quote.startLine)
  if (!file || !startLine || !Array.isArray(quote.lines)) return null
  const lines = quote.lines
    .slice(0, 30)
    .filter(
      (line): line is string => typeof line === "string" && line.length <= 400
    )
  if (lines.length === 0) return null
  const url = httpsUrl(quote.url)
  return { file, startLine, lines, ...(url ? { url } : {}) }
}

export type ChangeMedia = {
  viewport: string
  before: string
  after: string
  video?: { url: string; title: string; length: string; covers: string }
}

/** What a change looks like (I10): the page before and after at one size, and a narrated recording. */
export function mediaOf(value: unknown): ChangeMedia | null {
  if (!isRecord(value) || !isRecord(value.media)) return null
  const media = value.media
  const viewport = text(media.viewport, 80)
  const before = httpsUrl(media.before)
  const after = httpsUrl(media.after)
  if (!viewport || !before || !after) return null
  const video = isRecord(media.video) ? media.video : null
  const url = video ? httpsUrl(video.url) : null
  const title = video ? text(video.title, 150) : null
  const length = video ? text(video.length, 20) : null
  const covers = video ? text(video.covers, 200) : null
  return {
    viewport,
    before,
    after,
    ...(url && title && length && covers
      ? { video: { url, title, length, covers } }
      : {}),
  }
}
