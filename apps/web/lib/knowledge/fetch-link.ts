import "server-only"

import { lookup } from "node:dns/promises"
import { isIP } from "node:net"

import {
  htmlToText,
  KnowledgeInputError,
  normalizeText,
} from "@eve-super-agent/db"

// Reading a link added as a document (N2). The server fetches a person's address, so it must not become a way into the
// server's own network: only http(s), only public addresses (every address the name resolves to is checked, and each
// redirect again), a time limit and a size limit. The page's words are kept, not its markup.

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

export async function readLink(
  address: string
): Promise<{ title: string; text: string; bytes: number }> {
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
    }
  }
  throw new KnowledgeInputError("unreachable")
}
