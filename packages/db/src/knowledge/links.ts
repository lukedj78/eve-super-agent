// [[wikilinks]] in a page's markdown: what they say, where they are, and the words around them. Pure functions, shared by
// the database layer (links stored on save), the page (rendering and completion) and the `knowledge-graph` component.

export type ParsedLink = {
  /** The title as written, before any `|alias` or `#heading`. */
  title: string
  /** The title as stored and matched: lower case, spaces folded. */
  target: string
  /** What the reader sees: the alias, or the title. */
  label: string
  /** Character offsets of the whole `[[…]]` in the body. */
  start: number
  end: number
}

const LINK = /\[\[([^[\]\n]+?)\]\]/g

/** The form a title is matched in. */
export function linkTarget(title: string): string {
  return title.replace(/\s+/g, " ").trim().toLowerCase()
}

/** Every [[link]] in a body, in order. `[[Title|alias]]` and `[[Title#heading]]` name the page "Title". */
export function parseWikilinks(body: string): ParsedLink[] {
  const out: ParsedLink[] = []
  for (const match of body.matchAll(LINK)) {
    const inner = match[1]!
    const [ref, alias] = inner.split("|", 2) as [string, string | undefined]
    const title = ref.split("#", 1)[0]!.replace(/\s+/g, " ").trim()
    if (!title) continue
    out.push({
      title,
      target: linkTarget(title),
      label: (alias ?? ref).replace(/\s+/g, " ").trim() || title,
      start: match.index!,
      end: match.index! + match[0].length,
    })
  }
  return out
}

/** About `radius` characters either side of a range, on word boundaries, with ellipses where it was cut. */
export function contextAround(
  body: string,
  start: number,
  end: number,
  radius = 60
): string {
  let from = Math.max(0, start - radius)
  let to = Math.min(body.length, end + radius)
  if (from > 0) {
    const space = body.indexOf(" ", from)
    if (space !== -1 && space < start) from = space + 1
  }
  if (to < body.length) {
    const space = body.lastIndexOf(" ", to)
    if (space > end) to = space
  }
  const text = body.slice(from, to).replace(/\s+/g, " ").trim()
  return `${from > 0 ? "…" : ""}${text}${to < body.length ? "…" : ""}`
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The body with every [[link]] blanked out (same length), so a search for plain mentions skips linked ones. */
function withoutLinks(body: string) {
  return body.replace(LINK, (whole) => " ".repeat(whole.length))
}

/**
 * Where a title is mentioned in a body as plain words, not inside a link: whole words, any case. Offsets are in the
 * original body.
 */
export function findMentions(
  body: string,
  title: string
): { start: number; end: number }[] {
  const clean = title.replace(/\s+/g, " ").trim()
  if (clean.length < 3) return []
  const words = clean.split(" ").map(escape).join("\\s+")
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`,
    "giu"
  )
  const plain = withoutLinks(body)
  return [...plain.matchAll(pattern)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
  }))
}

/** The body with the first plain mention of `phrase` turned into a link to `title`. Null when there is none left. */
export function linkFirstMention(
  body: string,
  phrase: string,
  title: string
): string | null {
  const [first] = findMentions(body, phrase)
  if (!first) return null
  const words = body.slice(first.start, first.end)
  const link =
    linkTarget(words) === linkTarget(title)
      ? `[[${words}]]`
      : `[[${title}|${words}]]`
  return body.slice(0, first.start) + link + body.slice(first.end)
}

/** A page address from a title: lower case, letters and digits, hyphens. */
export function slugify(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
  return slug || "page"
}
