import type { SessionView } from "eve/events"
import { deliveries, runs } from "eve/events"

// What a conversation used (B4, B17): tokens over the whole session, and its cost. The provider's own figure when it
// gives one; otherwise an estimate from the model's list price per million tokens (cache reads at a tenth of the input
// price, cache writes at one and a quarter). A model not in the list has no estimate, and its cost stays unknown.

/** The conversation's channel as All conversations names it, from the channel that verified the caller. */
const CHAT_CHANNEL: Record<string, "slack" | "email" | "phone" | "voice"> = {
  slack: "slack",
  email: "email",
  texts: "phone",
  voice: "voice",
}

/** The web for a chat without a channel; null for a channel that has no conversations of its own (a webhook). */
export function chatChannelOf(
  from: unknown
): "web" | "slack" | "email" | "phone" | "voice" | null {
  return typeof from === "string" ? (CHAT_CHANNEL[from] ?? null) : "web"
}

type Price = { input: number; output: number }

/** List prices in dollars per million tokens, longest name first so "opus-5-5" wins over "opus-5". */
const PRICES: [string, Price][] = [
  ["claude-fable-5-2", { input: 8, output: 40 }],
  ["claude-fable-5-1", { input: 10, output: 50 }],
  ["claude-fable-5", { input: 10, output: 50 }],
  ["claude-opus-5-5", { input: 4, output: 20 }],
  ["claude-opus-5", { input: 5, output: 25 }],
  ["claude-opus-4-8", { input: 5, output: 25 }],
  ["claude-opus-4-7", { input: 5, output: 25 }],
  ["claude-opus-4-6", { input: 5, output: 25 }],
  ["claude-sonnet-5-5", { input: 2, output: 10 }],
  ["claude-sonnet-5", { input: 2, output: 10 }],
  ["claude-sonnet-4-6", { input: 3, output: 15 }],
  ["claude-haiku-5-5", { input: 0.1, output: 0.5 }],
  ["claude-haiku-4-5", { input: 1, output: 5 }],
]

export function priceOf(modelId: string | undefined): Price | null {
  if (!modelId) return null
  const name = modelId.toLowerCase().replace(/[._]/g, "-")
  return PRICES.find(([id]) => name.includes(id))?.[1] ?? null
}

/** Tokens and cost (millionths of a dollar, null when any run's cost is unknown) over the whole session. */
export function sessionUsage(view: SessionView): {
  tokens: number
  costMicros: number | null
} {
  let tokens = 0
  let cost: number | null = 0
  for (const run of runs(view)) {
    const used = run.usage
    if (!used) continue
    tokens +=
      used.inputTokens +
      used.outputTokens +
      used.cacheReadTokens +
      used.cacheWriteTokens
    if (cost === null) continue
    if (typeof used.costUsd === "number") {
      cost += used.costUsd * 1_000_000
      continue
    }
    const price = priceOf(run.responseModelId ?? run.modelId)
    if (!price) {
      cost = null
      continue
    }
    cost +=
      used.inputTokens * price.input +
      used.outputTokens * price.output +
      used.cacheReadTokens * price.input * 0.1 +
      used.cacheWriteTokens * price.input * 1.25
  }
  return { tokens, costMicros: cost === null ? null : Math.round(cost) }
}

/** How many messages people sent in the session. */
export function messagesSent(view: SessionView): number {
  return deliveries(view).filter((delivery) =>
    (delivery.parts ?? []).some((part) => part.kind === "text")
  ).length
}

/** The first thing the person wrote in the session, for a channel conversation's title. */
export function firstWords(view: SessionView): string {
  for (const delivery of deliveries(view))
    for (const part of delivery.parts ?? [])
      if (part.kind === "text" && part.text.trim()) return spokenText(part.text)
  return ""
}

/** What the person wrote, without the envelope a channel wraps it in (Slack's `<content>`) or mentions of Eve. */
export function spokenText(text: string): string {
  const content = /<content>([\s\S]*?)<\/content>/.exec(text)?.[1] ?? text
  return content
    .replace(/<@[A-Z0-9]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
}
