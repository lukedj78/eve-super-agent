import { lookup } from "node:dns/promises"
import { isIP } from "node:net"

import { KnowledgeInputError } from "./access.ts"
import { htmlToText, normalizeText } from "./text.ts"

// Reading a link added as a document (N2), or a page of a company source (F6). The server fetches an address someone
// typed, so it must not become a way into the server's own network: only http(s), only public addresses (every address
// the name resolves to is checked, and each redirect again), a time limit and a size limit. The page's words are kept,
// not its markup, with the links it has to other pages of the same site.

const MAX_BYTES = 2 * 1024 * 1024
const TIMEOUT_MS = 10_000
const MAX_REDIRECTS = 3

function privateAddress(address: string): boolean {
  if (isIP(address) === 6) {
    const a = address.toLowerCase()
    if (a === "::1" || a === "::") return true
    if (a.startsWith("fc") || a.startsWith("fd") || a.startsWith("fe80"))
      return true
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a)
    return mapped ? privateAddress(mapped[1]!) : false
  }
  const [a, b] = address.split(".").map(Number) as [number, number]
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new KnowledgeInputError("url")
  const host = url.hostname.replace(/^\[|\]$/g, "")
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal")
  )
    throw new KnowledgeInputError("url")
  const addresses = isIP(host)
    ? [host]
    : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address)
  if (!addresses.length) throw new KnowledgeInputError("unreachable")
  if (addresses.some(privateAddress)) throw new KnowledgeInputError("url")
}

/** Whether a web address is one the server may call: http(s), and every address its name resolves to is public. */
export async function isPublicUrl(url: URL): Promise<boolean> {
  try {
    await assertPublic(url)
    return true
  } catch {
    return false
  }
}

export type ReadPage = {
  title: string
  text: string
  bytes: number
  /** The address it ended on, after any redirect. */
  url: string
  /** Its links to other pages of the same host, without fragments, once each (at most 200). */
  links: string[]
}

/** The same-host links of an HTML page, absolute and without their fragment. */
export function sameSiteLinks(html: string, base: URL): string[] {
  const found = new Set<string>()
  for (const match of html.matchAll(
    /<a\s[^>]*href\s*=\s*["']([^"'#][^"']*)["']/gi
  )) {
    try {
      const url = new URL(match[1]!, base)
      url.hash = ""
      if (url.host !== base.host || !/^https?:$/.test(url.protocol)) continue
      if (url.href !== base.href) found.add(url.href)
    } catch {
      // Not an address.
    }
    if (found.size >= 200) break
  }
  return [...found]
}

export async function readLink(address: string): Promise<ReadPage> {
  let url = new URL(address)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url)
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "text/html,text/plain,text/markdown;q=0.9,*/*;q=0.1" },
    }).catch(() => {
      throw new KnowledgeInputError("unreachable")
    })
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get("location")
      if (!next) throw new KnowledgeInputError("unreachable")
      url = new URL(next, url)
      continue
    }
    if (!response.ok || !response.body)
      throw new KnowledgeInputError("unreachable")
    const type = response.headers.get("content-type") ?? ""
    if (!/^(text\/|application\/(json|xhtml))/.test(type))
      throw new KnowledgeInputError("unsupported")
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BYTES) {
        await reader.cancel()
        throw new KnowledgeInputError("tooLarge")
      }
      chunks.push(value)
    }
    const raw = new TextDecoder().decode(Buffer.concat(chunks))
    const html = type.includes("html")
    const title =
      (html && /<title[^>]*>([^<]{1,200})<\/title>/i.exec(raw)?.[1]?.trim()) ||
      url.hostname + url.pathname.replace(/\/$/, "")
    const text = normalizeText(html ? htmlToText(raw) : raw)
    if (!text) throw new KnowledgeInputError("empty")
    return {
      title: normalizeText(htmlToText(title)).slice(0, 200),
      text,
      bytes,
      url: url.href,
      links: html ? sameSiteLinks(raw, url) : [],
    }
  }
  throw new KnowledgeInputError("unreachable")
}
