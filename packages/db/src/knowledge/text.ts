import { KnowledgeInputError } from "./access.ts"

// Reading a document's text and cutting it into passages. Ours, with no parser library: the formats read today are the
// ones that are text already (plain text, Markdown, CSV, JSON, HTML). Anything else is refused with `unsupported`, and the
// document shows "failed" with that reason, so nobody believes a PDF was read when it was not.

/** Files larger than this are refused before reading (N2 "file too large"). */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

const TEXT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "text/csv",
  "text/html",
  "application/json",
  "application/xhtml+xml",
])
const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
  "html",
  "htm",
  "log",
])

const extensionOf = (name: string) =>
  /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ""

/** Whether a file of this name and type can be read. */
export function isReadableFile(name: string, mimeType: string | null) {
  return (
    TEXT_EXTENSIONS.has(extensionOf(name)) ||
    (!!mimeType && TEXT_TYPES.has(mimeType.split(";")[0]!.trim()))
  )
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

/** The words of an HTML page: scripts, styles and tags dropped, blocks on their own lines. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /<\/?(p|div|section|article|li|tr|h[1-6]|br|hr|blockquote|pre|table|ul|ol)\b[^>]*>/gi,
      "\n"
    )
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] === "#") {
        const n =
          code[1] === "x" || code[1] === "X"
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10)
        return Number.isFinite(n) ? String.fromCodePoint(n) : whole
      }
      return ENTITIES[code.toLowerCase()] ?? whole
    })
}

/** Spaces folded, at most one empty line between paragraphs. */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** The text of an uploaded file. Throws `unsupported` for a format it cannot read, `tooLarge`, or `empty`. */
export function readFileText(
  name: string,
  mimeType: string | null,
  bytes: Uint8Array
): string {
  if (bytes.byteLength > MAX_DOCUMENT_BYTES)
    throw new KnowledgeInputError("tooLarge")
  if (!isReadableFile(name, mimeType))
    throw new KnowledgeInputError("unsupported")
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes)
  const ext = extensionOf(name)
  const html =
    ext === "html" || ext === "htm" || mimeType?.startsWith("text/html")
  const text = normalizeText(html ? htmlToText(raw) : raw)
  if (!text) throw new KnowledgeInputError("empty")
  return text
}

/**
 * Cuts a text into passages of about `size` characters that repeat `overlap` characters of the one before. Cuts fall on
 * a paragraph, then a sentence, then a space, whichever is nearest the size without passing it; a single word longer
 * than the size is cut where it must be.
 */
export function chunkText(text: string, size = 1200, overlap = 150): string[] {
  const clean = normalizeText(text)
  if (!clean) return []
  const max = Math.max(200, size)
  const back = Math.min(Math.max(0, overlap), Math.floor(max / 2))
  const chunks: string[] = []
  let start = 0
  while (start < clean.length) {
    let end = Math.min(clean.length, start + max)
    if (end < clean.length) {
      const window = clean.slice(start, end)
      const floor = Math.floor(max * 0.5)
      const cut = [
        window.lastIndexOf("\n\n"),
        Math.max(
          window.lastIndexOf(". "),
          window.lastIndexOf("? "),
          window.lastIndexOf("! "),
          window.lastIndexOf(".\n")
        ) + 1,
        window.lastIndexOf("\n"),
        window.lastIndexOf(" "),
      ].find((at) => at > floor)
      if (cut !== undefined) end = start + cut
    }
    const piece = clean.slice(start, end).trim()
    if (piece) chunks.push(piece)
    if (end >= clean.length) break
    let next = end - back
    // Start the next passage on a word, not in the middle of one.
    const space = clean.indexOf(" ", next)
    if (back > 0 && space !== -1 && space < end) next = space + 1
    start = Math.max(next, start + 1)
  }
  return chunks
}
