import type { AnalystResult } from "@/components/screens/workruns/e7-analyst-answer"
import type { PublicationItem } from "@/components/screens/workruns/e9-publication-approval"
import type { Purchase } from "@/components/screens/workruns/e11-purchase-approval"

import { isNumber, isRecord, isText, listOf, oneOf, textsOf } from "./results"

// E7, E9 and E11: the work Eve asks about before it does it, drawn as the boards' cards in the chat. A tool call whose
// input says `ui: "query-cost"`, `"publication"` or `"purchase"` (with every field that card needs) is approved on that
// card; its output then says how it went (`"analyst-answer"`, `"publication-result"`, `"purchase-result"` or
// `"purchase-changed"`). A query cheap enough to run without asking returns its answer alone. The agent's own tools
// send these shapes (run_query, cms_publish, browser_purchase), and so do the browser tests' tools. Every field is
// checked, since an input or an output is whatever the tool sent.

export type WorkAsk =
  | { ui: "query-cost"; result: AnalystResult; description?: string }
  | {
      ui: "publication"
      destination: string
      items: PublicationItem[]
    }
  | {
      ui: "purchase"
      purchase: Omit<Purchase, "request" | "steps">
      description?: string
    }

export type WorkOutcome =
  | { ui: "analyst-answer"; result: AnalystResult }
  | {
      ui: "publication-result"
      items: PublicationItem[]
      decided?: { by: string; at: string }
      failure?: string
    }
  | {
      ui: "purchase-result"
      decided: { by: string; at: string; order: string }
    }
  | { ui: "purchase-changed"; changed: { total: string; limit: string } }

const isLong = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max

function costOf(value: unknown): AnalystResult["cost"] | null {
  const cost = textsOf(value, ["estimate", "rows", "time"])
  if (!cost || !isRecord(value)) return null
  return {
    estimate: cost.estimate!,
    rows: cost.rows!,
    time: cost.time!,
    ...(isText(value.charged) ? { charged: value.charged } : {}),
  }
}

/** The query, its cost and (once it ran) the chart and the table behind it. */
function analystOf(value: Record<string, unknown>, answered: boolean) {
  const cost = costOf(value.cost)
  if (!cost || !isText(value.askedBy) || !isLong(value.sql, 4000)) return null
  const titles = textsOf(value.chart, ["title", "description"])
  const bars = isRecord(value.chart)
    ? listOf(
        value.chart.bars,
        (bar) =>
          isRecord(bar) &&
          isText(bar.label) &&
          isText(bar.display) &&
          isNumber(bar.value)
            ? {
                label: bar.label,
                display: bar.display,
                value: Math.max(0, bar.value),
              }
            : null,
        24
      )
    : null
  const chart =
    titles && bars
      ? { title: titles.title!, description: titles.description!, bars }
      : null
  const head = isRecord(value.table)
    ? listOf(value.table.head, (cell) => (isText(cell) ? cell : null), 8)
    : null
  const rows =
    isRecord(value.table) && head
      ? listOf(
          value.table.rows,
          (row) =>
            Array.isArray(row) &&
            row.length === head.length &&
            row.every(isText)
              ? (row as string[])
              : null,
          60
        )
      : null
  if (answered && (!chart || !rows)) return null
  return {
    askedBy: value.askedBy,
    sql: value.sql,
    cost,
    chart: chart ?? { title: "", description: "", bars: [] },
    table: head && rows ? { head, rows } : { head: [], rows: [] },
  } satisfies AnalystResult
}

const KINDS = ["entry", "asset"] as const
const ICONS = ["file-text", "mail", "image", "film"] as const
const CHANGES = ["new", "changed"] as const
const RESULTS = ["published", "failed", "not-published"] as const

function itemsOf(value: unknown, withResult: boolean) {
  return listOf(
    value,
    (item) => {
      const texts = textsOf(item, ["title", "detail"])
      if (!texts || !isRecord(item)) return null
      const kind = oneOf(KINDS, item.kind)
      const change = oneOf(CHANGES, item.change)
      const result = oneOf(RESULTS, item.result)
      if (!kind || !change || (withResult && !result)) return null
      return {
        title: texts.title!,
        detail: texts.detail!,
        kind,
        change,
        icon:
          oneOf(ICONS, item.icon) ?? (kind === "asset" ? "image" : "file-text"),
        ...(result ? { result } : {}),
      } satisfies PublicationItem
    },
    40
  )
}

/** The card a call asks its approval on, or null when it asks for none or is not what that card needs. */
export function workAskOf(input: unknown): WorkAsk | null {
  if (!isRecord(input)) return null
  switch (input.ui) {
    case "query-cost": {
      const result = analystOf(input, false)
      return result
        ? {
            ui: "query-cost",
            result,
            ...(isText(input.description)
              ? { description: input.description }
              : {}),
          }
        : null
    }
    case "publication": {
      const items = itemsOf(input.items, false)
      return items && isText(input.destination)
        ? { ui: "publication", destination: input.destination, items }
        : null
    }
    case "purchase": {
      const texts = textsOf(input, ["item", "seller", "total", "card"])
      const lines = listOf(
        input.lines,
        (line) => {
          const texts = textsOf(line, ["label", "value"])
          return texts ? { label: texts.label!, value: texts.value! } : null
        },
        12
      )
      const checks = listOf(input.checks, (check) =>
        isText(check) ? check : null
      )
      return texts && lines && checks
        ? {
            ui: "purchase",
            purchase: {
              item: texts.item!,
              seller: texts.seller!,
              total: texts.total!,
              card: texts.card!,
              lines,
              checks,
            },
            ...(isText(input.description)
              ? { description: input.description }
              : {}),
          }
        : null
    }
    default:
      return null
  }
}

/** How the work went, from the call's output; null when the output is none of these. */
export function workOutcomeOf(output: unknown): WorkOutcome | null {
  if (!isRecord(output)) return null
  switch (output.ui) {
    case "analyst-answer": {
      const result = analystOf(output, true)
      return result ? { ui: "analyst-answer", result } : null
    }
    case "publication-result": {
      const items = itemsOf(output.items, true)
      const decided = textsOf(output.decided, ["by", "at"])
      return items
        ? {
            ui: "publication-result",
            items,
            ...(decided
              ? { decided: { by: decided.by!, at: decided.at! } }
              : {}),
            ...(isText(output.failure) ? { failure: output.failure } : {}),
          }
        : null
    }
    case "purchase-result": {
      const decided = textsOf(output.decided, ["by", "at", "order"])
      return decided
        ? {
            ui: "purchase-result",
            decided: {
              by: decided.by!,
              at: decided.at!,
              order: decided.order!,
            },
          }
        : null
    }
    case "purchase-changed": {
      const changed = textsOf(output.changed, ["total", "limit"])
      return changed
        ? {
            ui: "purchase-changed",
            changed: { total: changed.total!, limit: changed.limit! },
          }
        : null
    }
    default:
      return null
  }
}
