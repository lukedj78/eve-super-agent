import type { EveMessagePart } from "eve/react"
import type { IntegrationService } from "@/components/screens/settings/g2-integrations"
import { ICONS } from "@/lib/integrations/icons"

import { isRecord, isText } from "./results"

// B5 and B7 from what the agent's tools return. A tool that read documents (`search_knowledge`, `read_wiki_page`)
// returns `sources`: the evidence drawn under the reply, as every channel draws it (I1). `offer_connection` returns
// `{ ui: "connect", service, reason }`: the card that offers to connect the app. Every field is checked, since an
// output is whatever the tool sent.

export type AnswerSource = {
  n: number
  title: string
  where: string
  /** Where the source opens: a link on the app's own address, or an https page. */
  href?: string
}

/**
 * A link that opens in the app (on `origin`, the page's own address) or on an https page; anything else is left out.
 * Without an origin, only https pages.
 */
function hrefOf(value: unknown, origin: string): string | undefined {
  if (typeof value !== "string" || value.length > 2000) return undefined
  try {
    const url = origin ? new URL(value, origin) : new URL(value)
    if (origin && url.origin === origin)
      return `${url.pathname}${url.search}${url.hash}`
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

/** The sources of a reply's completed calls, once each, in their numbered order (at most ten). */
export function sourcesOf(
  parts: readonly EveMessagePart[],
  origin: string
): AnswerSource[] {
  const found = new Map<string, AnswerSource>()
  for (const part of parts) {
    if (part.type !== "tool" || part.state !== "completed") continue
    const output = part.output
    if (!isRecord(output) || !Array.isArray(output.sources)) continue
    for (const item of output.sources.slice(0, 20)) {
      if (!isRecord(item) || !isText(item.title) || !isText(item.where))
        continue
      const href = hrefOf(item.url, origin)
      const key = href ?? `${item.title}\n${item.where}`
      if (found.has(key)) continue
      const n =
        typeof item.n === "number" && Number.isInteger(item.n) && item.n > 0
          ? item.n
          : found.size + 1
      found.set(key, {
        n,
        title: item.title,
        where: item.where,
        ...(href ? { href } : {}),
      })
    }
  }
  return [...found.values()].sort((a, b) => a.n - b.n).slice(0, 10)
}

export type ConnectOffer = {
  service: IntegrationService
  reason: string
}

/** The app `offer_connection` offers, or null when the output is anything else. */
export function connectOfferOf(output: unknown): ConnectOffer | null {
  if (!isRecord(output) || output.ui !== "connect") return null
  const service = (Object.keys(ICONS) as IntegrationService[]).find(
    (item) => item === output.service
  )
  if (!service || !isText(output.reason)) return null
  return { service, reason: output.reason }
}

export type BrowserCard =
  | { kind: "task"; id: string; title: string }
  | { kind: "handoff"; id: string; need: string; path: string; expiresAt: Date }
  | {
      kind: "sign-in"
      id: string
      site: string
      account: string
      path: string
      expiresAt: Date
    }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The browser card under the step that asked for it: the task Eve opened (`browser_open`, followed on D1) or the
 * step it hands to the person (`browser_handoff`, the D2 link). The link is opened on this app only, by its path.
 */
export function browserCardOf(output: unknown): BrowserCard | null {
  if (!isRecord(output) || !isText(output.id) || !UUID.test(output.id))
    return null
  if (output.ui === "browser-task" && isText(output.title))
    return { kind: "task", id: output.id, title: output.title }
  if (output.ui === "sign-in") {
    const token = /\/approve\/([A-Za-z0-9_-]{16,128})$/.exec(
      isText(output.link) ? output.link : ""
    )?.[1]
    const expiresAt = new Date(isText(output.expiresAt) ? output.expiresAt : "")
    if (
      !token ||
      !isText(output.site) ||
      !isText(output.account) ||
      Number.isNaN(expiresAt.getTime())
    )
      return null
    return {
      kind: "sign-in",
      id: output.id,
      site: output.site,
      account: output.account,
      path: `/approve/${token}`,
      expiresAt,
    }
  }
  if (
    output.ui !== "browser-handoff" ||
    !isText(output.need) ||
    !isText(output.link) ||
    !isText(output.expiresAt)
  )
    return null
  const token = /\/handoff\/([A-Za-z0-9_-]{16,128})$/.exec(output.link)?.[1]
  const expiresAt = new Date(output.expiresAt)
  if (!token || Number.isNaN(expiresAt.getTime())) return null
  return {
    kind: "handoff",
    id: output.id,
    need: output.need,
    path: `/handoff/${token}`,
    expiresAt,
  }
}
