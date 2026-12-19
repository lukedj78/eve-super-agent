import { createHash } from "node:crypto"

import {
  type Db,
  type PageWatchDue,
  type ReadPage,
  readLink,
  recordWatchCheck,
} from "@eve-super-agent/db"

// Checking a watch (E10): Eve reads the watched page with the knowledge base's reader (public addresses only, size and
// time limits; no browser and no model, so a check costs nothing) and decides from the page's words. A price watch
// reads the first price on the page and compares it with the number in the condition ("under €120", "above 50"); a
// stock watch looks for words that say it can be bought; any other watch fires when the page changes or, with a
// condition, when the page shows its words. An alert is added when the condition starts to hold, not on every check,
// and when the page fails twice in a row.

/** The address a watch reads: what the person wrote, with https:// when they wrote only the site. */
export function watchAddress(what: string): string | null {
  const text = what.trim()
  const candidate = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(candidate)
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".")
      ? url.toString()
      : null
  } catch {
    return null
  }
}

const MONEY =
  /(?:([€$£¥])\s?(\d[\d.,\s]*\d|\d))|(?:(\d[\d.,\s]*\d|\d)\s?(€|eur\b|usd\b|\$|£|gbp\b))/gi

/** "1.299,00" and "1,299.00" and "1299" as numbers; null when it is not one. */
function amountOf(raw: string): number | null {
  const digits = raw.replace(/\s/g, "")
  const lastSep = Math.max(digits.lastIndexOf(","), digits.lastIndexOf("."))
  const decimals =
    lastSep >= 0 && digits.length - lastSep - 1 <= 2 ? lastSep : -1
  const whole = (decimals >= 0 ? digits.slice(0, decimals) : digits).replace(
    /[.,]/g,
    ""
  )
  const fraction = decimals >= 0 ? digits.slice(decimals + 1) : ""
  const value = Number(`${whole}${fraction ? `.${fraction}` : ""}`)
  return Number.isFinite(value) ? value : null
}

/** The first price on the page, as written and as a number. */
export function firstPrice(
  text: string
): { shown: string; value: number } | null {
  for (const match of text.matchAll(MONEY)) {
    const value = amountOf(match[2] ?? match[3] ?? "")
    if (value !== null && value > 0)
      return { shown: match[0].replace(/\s+/g, " ").trim(), value }
  }
  return null
}

const BELOW = /\b(under|below|less than|cheaper than|sotto|meno di|inferiore)\b|</i
const ABOVE = /\b(over|above|more than|sopra|più di|oltre|superiore)\b|>/i
const OUT_OF_STOCK =
  /\b(out of stock|sold out|unavailable|currently unavailable|esaurit[oa]|non disponibile)\b/i
const IN_STOCK =
  /\b(in stock|add to (?:cart|basket|bag)|buy now|available now|disponibile|aggiungi al carrello|acquista ora)\b/i

export type WatchVerdict = {
  last: string
  met: boolean
  fingerprint: string
  /** What the alert says when the condition starts to hold. */
  alert?: string
}

/** What a check concludes from the page's words. */
export function judgeWatch(
  watch: Pick<PageWatchDue, "kind" | "condition" | "fingerprint">,
  page: { title: string; text: string }
): WatchVerdict {
  const text = page.text.replace(/\s+/g, " ").trim()
  const fingerprint = createHash("sha256").update(text).digest("hex")
  const condition = watch.condition.trim()
  if (watch.kind === "price") {
    const price = firstPrice(text)
    if (!price) return { last: "No price on the page", met: false, fingerprint }
    const limit = firstPrice(condition) ?? {
      shown: "",
      value: Number(/\d+(?:[.,]\d+)?/.exec(condition)?.[0]?.replace(",", ".")),
    }
    const met = Number.isFinite(limit.value)
      ? ABOVE.test(condition)
        ? price.value > limit.value
        : BELOW.test(condition) || !ABOVE.test(condition)
          ? price.value < limit.value
          : false
      : watch.fingerprint !== null && watch.fingerprint !== fingerprint
    return {
      last: price.shown,
      met,
      fingerprint,
      alert: condition
        ? `${price.shown}, ${condition}`
        : `The price is now ${price.shown}`,
    }
  }
  if (watch.kind === "stock") {
    const inStock = IN_STOCK.test(text) && !OUT_OF_STOCK.test(text)
    return {
      last: inStock ? "In stock" : "Out of stock",
      met: inStock,
      fingerprint,
      alert: "It is in stock",
    }
  }
  if (condition) {
    const met = text.toLowerCase().includes(condition.toLowerCase())
    return {
      last: met ? `The page says "${condition}"` : "Not on the page yet",
      met,
      fingerprint,
      alert: `The page now says "${condition}"`,
    }
  }
  const changed = watch.fingerprint !== null && watch.fingerprint !== fingerprint
  return {
    last: changed ? "Changed" : "No change",
    met: changed,
    fingerprint,
    alert: page.title ? `${page.title} changed` : "The page changed",
  }
}

/** Checks one watch and records what Eve saw. */
export async function checkWatch(
  db: Db,
  watch: PageWatchDue,
  read: (address: string) => Promise<ReadPage> = readLink,
  now: Date = new Date()
): Promise<WatchVerdict | { failed: true }> {
  const address = watchAddress(watch.what)
  let page: ReadPage
  try {
    if (!address) throw new Error("not an address")
    page = await read(address)
  } catch {
    // Once is a blip; twice in a row the person hears of it.
    await recordWatchCheck(
      db,
      watch.organizationId,
      watch.id,
      {
        last: "No answer",
        failed: true,
        ...(watch.state === "failing"
          ? { alert: "The page did not answer twice in a row" }
          : {}),
      },
      now
    )
    return { failed: true }
  }
  const verdict = judgeWatch(watch, page)
  // A change is news once: the watch that already fired keeps quiet until the condition stops holding.
  const news = verdict.met && watch.state !== "triggered"
  await recordWatchCheck(
    db,
    watch.organizationId,
    watch.id,
    {
      last: verdict.last,
      met: verdict.met,
      fingerprint: verdict.fingerprint,
      ...(news && verdict.alert ? { alert: verdict.alert } : {}),
    },
    now
  )
  return verdict
}
