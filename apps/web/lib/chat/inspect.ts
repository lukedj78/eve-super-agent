import type {
  StreamEvent,
  StreamFigures,
} from "@/components/screens/chat/b16-stream-inspector"

// B16: what an admin reads under a reply, built from the session's own stream (`useEveAgent().events`). Each
// turn gets its events in the order they came, timed from the turn's start, with the model that answered, the
// time the turn took, the tokens it spent and their cost when the provider reported one. Streamed text and
// call input arrive as many small progress records: they are left out, their completed part stands for them.

/** The part of an eve stream event this reads. `SessionStreamEvent` fits it. */
export type StreamFact = {
  readonly type: string
  readonly data?: unknown
  readonly scope?: { readonly turnId?: string }
  readonly meta?: { readonly at?: string }
}

export type TurnInspection = {
  figures: StreamFigures
  state: "finished" | "streaming" | "failed"
}

type Data = Record<string, unknown>
const record = (value: unknown): Data =>
  value && typeof value === "object" ? (value as Data) : {}
const text = (value: unknown) => (typeof value === "string" ? value : "")
const num = (value: unknown) => (typeof value === "number" ? value : 0)

const clip = (value: string, max: number) =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value

/** "00:01.20": minutes, seconds and hundredths since the turn started. */
export function clock(ms: number) {
  const safe = Math.max(0, ms)
  const minutes = Math.floor(safe / 60000)
  const seconds = Math.floor((safe % 60000) / 1000)
  const hundredths = Math.floor((safe % 1000) / 10)
  const two = (n: number) => String(n).padStart(2, "0")
  return `${two(minutes)}:${two(seconds)}.${two(hundredths)}`
}

const errorOf = (data: Data) => text(record(data.error).message)

/**
 * One line of the log for a fact, or null for the records it leaves out. `calls` remembers what each call is
 * called, since `call.settled` does not repeat it, and when it was asked for, for its duration.
 */
function lineFor(
  fact: StreamFact,
  data: Data,
  calls: Map<string, { name: string; at: number }>,
  at: number
): Omit<StreamEvent, "at"> | null {
  switch (fact.type) {
    case "turn.started":
      return { kind: "start", detail: text(data.turnId) }
    case "turn.paused":
      return {
        kind: "pause",
        detail: (Array.isArray(data.awaiting) ? data.awaiting : [])
          .map((entry) => text(record(entry).interactionId))
          .join(", "),
      }
    case "turn.settled": {
      const outcome = text(data.outcome)
      const error = errorOf(data)
      return {
        kind: outcome === "failed" ? "error" : "finish",
        detail: error ? `${outcome} · ${error}` : outcome,
        ...(outcome === "failed" ? { failed: true } : {}),
      }
    }
    case "model.started":
      return {
        kind: "model",
        detail:
          num(data.attempt) > 1
            ? `${text(data.modelId)} · attempt ${num(data.attempt)}`
            : text(data.modelId),
      }
    case "model.retried":
      return { kind: "retry", detail: errorOf(data) || fact.type }
    case "model.settled": {
      const outcome = text(data.outcome)
      const reason = text(data.finishReason)
      const error = errorOf(data)
      return {
        kind: "model",
        detail: [outcome, reason, error].filter(Boolean).join(" · "),
        ...(outcome === "failed" ? { failed: true } : {}),
      }
    }
    case "call.requested": {
      const capability = record(data.capability)
      const name = text(capability.name)
      calls.set(text(data.callId), { name, at })
      const input =
        data.input === undefined ? "" : ` ${JSON.stringify(data.input)}`
      return { kind: "tool", detail: clip(`${name}${input}`, 120) }
    }
    case "call.settled": {
      const call = calls.get(text(data.callId))
      const outcome = text(data.outcome)
      const error = errorOf(data)
      const took = call ? ` · ${Math.round(at - call.at)} ms` : ""
      return {
        kind: "result",
        detail: `${call?.name ?? text(data.callId)} ${outcome}${error ? ` · ${error}` : took}`,
        ...(outcome === "failed" ? { failed: true } : {}),
      }
    }
    case "interaction.requested": {
      const request = record(data.request)
      return {
        kind: "ask",
        detail: clip(`${text(request.kind)} · ${text(request.prompt)}`, 120),
      }
    }
    case "interaction.settled":
      return { kind: "answer", detail: text(data.outcome) || fact.type }
    case "content.completed": {
      const kind = text(data.kind)
      if (kind !== "text" && kind !== "reasoning") return null
      const value = text(data.value) || text(data.fallbackText)
      return {
        kind: kind === "text" ? "text" : "think",
        detail: `"${clip(value.replace(/\s+/g, " ").trim(), 60)}"`,
      }
    }
    case "usage.recorded": {
      const usage = record(data.usage)
      return {
        kind: "usage",
        detail: `${num(usage.inputTokens)} in · ${num(usage.outputTokens)} out`,
      }
    }
    default:
      return null
  }
}

/**
 * The inspection of every turn in a stream, by turn id. A turn's facts are the ones between its `turn.started`
 * and its `turn.settled`: a session runs one turn at a time.
 */
export function inspectTurns(
  events: readonly StreamFact[],
  locale: string,
  none: string
): Map<string, TurnInspection> {
  const turns = new Map<
    string,
    {
      start: number
      end?: number
      outcome?: string
      models: string[]
      tokens: number
      cost?: number
      lines: StreamEvent[]
    }
  >()
  const calls = new Map<string, { name: string; at: number }>()
  let current: string | undefined
  for (const fact of events) {
    const data = record(fact.data)
    const at = Date.parse(fact.meta?.at ?? "")
    if (fact.type === "turn.started") {
      current = text(data.turnId)
      turns.set(current, {
        start: at,
        models: [],
        tokens: 0,
        lines: [],
      })
    }
    const id = fact.scope?.turnId ?? current
    const turn = id ? turns.get(id) : undefined
    if (!turn) continue
    if (fact.type === "model.started") {
      const model = text(data.modelId)
      if (model && !turn.models.includes(model)) turn.models.push(model)
    }
    if (fact.type === "usage.recorded") {
      const usage = record(data.usage)
      turn.tokens += num(usage.inputTokens) + num(usage.outputTokens)
      if (typeof usage.costUsd === "number")
        turn.cost = (turn.cost ?? 0) + usage.costUsd
    }
    if (fact.type === "turn.settled") {
      turn.end = at
      turn.outcome = text(data.outcome)
      if (id === current) current = undefined
    }
    const line = lineFor(fact, data, calls, at)
    if (line)
      turn.lines.push({
        at: clock(Number.isNaN(at) ? 0 : at - turn.start),
        ...line,
      })
  }
  const numbers = new Intl.NumberFormat(locale)
  const seconds = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "second",
    unitDisplay: "narrow",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const dollars = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
  })
  const inspections = new Map<string, TurnInspection>()
  for (const [id, turn] of turns) {
    const settled = turn.end !== undefined
    inspections.set(id, {
      figures: {
        runId: id,
        model: turn.models.join(", ") || none,
        latency:
          settled && !Number.isNaN(turn.start)
            ? seconds.format(((turn.end ?? 0) - turn.start) / 1000)
            : none,
        tokens: turn.tokens ? numbers.format(turn.tokens) : none,
        cost: turn.cost === undefined ? none : dollars.format(turn.cost),
        events: turn.lines,
      },
      state: !settled
        ? "streaming"
        : turn.outcome === "failed"
          ? "failed"
          : "finished",
    })
  }
  return inspections
}
