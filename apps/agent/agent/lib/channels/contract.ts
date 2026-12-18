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
