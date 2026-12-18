import type { GeneratedCard } from "@/components/screens/chat/b9-generative-card"
import type {
  ResultSet,
  ResultTask,
} from "@/components/screens/chat/b15-result-cards"

// B9 and B15: what a tool returns, drawn as a card in the reply when it says which card it is. A tool's output with
// `ui` set to one of the kinds below, and the fields that kind needs, becomes that card; anything else stays a step
// line. The agent's own tools adopt this shape with its wiring (roadmap P-8); the browser tests' `render_ui` already
// does. Every field is checked, since an output is whatever the tool sent.

export type ChatResult =
  | ({ ui: "chart" } & Pick<
      GeneratedCard,
      "title" | "period" | "total" | "days" | "max" | "rows"
    >)
  | { ui: "task-list"; title: string; tasks: ResultTask[] }
  | ({ ui: "task" } & Pick<
      ResultSet["task"],
      "title" | "step" | "progress" | "details"
    >)
  | ({ ui: "statistics"; title: string } & Pick<
      ResultSet["statistics"],
      "period" | "figures"
    >)
  | ({ ui: "text-analysis"; title: string } & Pick<
      ResultSet["analysis"],
      "source" | "sentiment" | "intent" | "confidence" | "phrases" | "summary"
    >)

export type Data = Record<string, unknown>
export const isRecord = (value: unknown): value is Data =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)
export const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 400
export const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)
export const listOf = <T>(
  value: unknown,
  each: (item: unknown) => T | null,
  max = 50
): T[] | null => {
  if (!Array.isArray(value) || value.length === 0 || value.length > max)
    return null
  const items = value.map(each)
  return items.every((item): item is T => item !== null) ? items : null
}
export const textsOf = (value: unknown, keys: readonly string[]) =>
  isRecord(value) && keys.every((key) => isText(value[key]))
    ? (Object.fromEntries(keys.map((key) => [key, value[key]])) as Record<
        string,
        string
      >)
    : null

const STATUSES = ["open", "done", "overdue"] as const
const TRENDS = ["up", "down", "flat"] as const
const TONES = ["positive", "negative", "neutral"] as const
export const oneOf = <T extends string>(list: readonly T[], value: unknown) =>
  list.includes(value as T) ? (value as T) : null

/** The card a tool's output asks for, or null when it asks for none or is not what that card needs. */
export function resultOf(output: unknown): ChatResult | null {
  if (!isRecord(output)) return null
  switch (output.ui) {
    case "chart": {
      const head = textsOf(output, ["title", "period"])
      const total = textsOf(output.total, ["label", "value", "delta"])
      const days = listOf(
        output.days,
        (day) =>
          isRecord(day) && isText(day.label) && isNumber(day.value)
            ? { label: day.label, value: Math.max(0, day.value) }
            : null,
        14
      )
      const rows = listOf(output.rows, (row) => {
        const texts = textsOf(row, ["product", "sold", "revenue"])
        return texts
          ? {
              product: texts.product!,
              sold: texts.sold!,
              revenue: texts.revenue!,
            }
          : null
      })
      if (!head || !total || !days || !rows) return null
      return {
        ui: "chart",
        title: head.title!,
        period: head.period!,
        total: {
          label: total.label!,
          value: total.value!,
          delta: total.delta!,
        },
        days,
        max: Math.max(1, ...days.map((day) => day.value)),
        rows,
      }
    }
    case "task-list": {
      const tasks = listOf(output.tasks, (task) => {
        const texts = textsOf(task, ["id", "title", "due"])
        const status = isRecord(task) ? oneOf(STATUSES, task.status) : null
        return texts && status
          ? { id: texts.id!, title: texts.title!, due: texts.due!, status }
          : null
      })
      return tasks && isText(output.title)
        ? { ui: "task-list", title: output.title, tasks }
        : null
    }
    case "task": {
      const head = textsOf(output, ["title", "step"])
      const details = listOf(
        output.details,
        (detail) => {
          const texts = textsOf(detail, ["label", "value"])
          return texts ? { label: texts.label!, value: texts.value! } : null
        },
        12
      )
      if (!head || !details || !isNumber(output.progress)) return null
      return {
        ui: "task",
        title: head.title!,
        step: head.step!,
        progress: Math.min(100, Math.max(0, output.progress)),
        details,
      }
    }
    case "statistics": {
      const figures = listOf(
        output.figures,
        (figure) => {
          const texts = textsOf(figure, ["label", "value", "delta", "note"])
          const trend = isRecord(figure) ? oneOf(TRENDS, figure.trend) : null
          const tone = isRecord(figure) ? oneOf(TONES, figure.tone) : null
          return texts && trend && tone
            ? {
                label: texts.label!,
                value: texts.value!,
                delta: texts.delta!,
                note: texts.note!,
                trend,
                tone,
              }
            : null
        },
        8
      )
      const head = textsOf(output, ["title", "period"])
      if (!head || !figures) return null
      return {
        ui: "statistics",
        title: head.title!,
        period: head.period!,
        figures,
      }
    }
    case "text-analysis": {
      const texts = textsOf(output, [
        "title",
        "source",
        "sentiment",
        "intent",
        "summary",
      ])
      const phrases = listOf(
        output.phrases,
        (phrase) => (isText(phrase) ? phrase : null),
        12
      )
      if (!texts || !phrases || !isNumber(output.confidence)) return null
      return {
        ui: "text-analysis",
        title: texts.title!,
        source: texts.source!,
        sentiment: texts.sentiment!,
        intent: texts.intent!,
        summary: texts.summary!,
        phrases,
        confidence: Math.min(1, Math.max(0, output.confidence)),
      }
    }
    default:
      return null
  }
}
