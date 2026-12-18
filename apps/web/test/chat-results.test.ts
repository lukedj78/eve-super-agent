import { describe, expect, it } from "vitest"

import { resultOf } from "../lib/chat/results"

describe("result cards (B9, B15)", () => {
  it("reads a task list and leaves out a task it cannot read", () => {
    const tasks = [
      { id: "t1", title: "Send the report", due: "Today", status: "overdue" },
    ]
    const title = "Launch tasks"
    expect(resultOf({ ui: "task-list", title, tasks })).toEqual({ ui: "task-list", title, tasks })
    expect(resultOf({ ui: "task-list", title, tasks: [{ ...tasks[0], status: "late" }] })).toBeNull()
    expect(resultOf({ ui: "task-list", title, tasks: [] })).toBeNull()
    expect(resultOf({ ui: "task-list", tasks })).toBeNull()
  })

  it("draws a chart only with all of it, and scales its columns", () => {
    const chart = {
      ui: "chart",
      title: "Sales",
      period: "This week",
      total: { label: "Revenue", value: "4,820 EUR", delta: "+12%" },
      days: [
        { label: "Mon", value: 520 },
        { label: "Tue", value: -5 },
      ],
      rows: [{ product: "Shirt", sold: "42", revenue: "1,680 EUR" }],
    }
    const result = resultOf(chart)
    expect(result).toMatchObject({ ui: "chart", max: 520 })
    expect(result?.ui === "chart" && result.days[1]?.value).toBe(0)
    expect(resultOf({ ui: "chart", title: "Sales" })).toBeNull()
  })

  it("keeps a task's progress and an analysis's confidence in range", () => {
    expect(
      resultOf({ ui: "task", title: "Digest", step: "Reading", progress: 140, details: [{ label: "Started", value: "10:02" }] })
    ).toMatchObject({ progress: 100 })
    expect(
      resultOf({ ui: "text-analysis", title: "Email", source: "Email", sentiment: "Positive", intent: "Exchange", summary: "Wants an S.", phrases: ["too long"], confidence: 3 })
    ).toMatchObject({ confidence: 1 })
  })

  it("asks for no card when the output does not name one", () => {
    expect(resultOf({ sent: true })).toBeNull()
    expect(resultOf("text")).toBeNull()
    expect(resultOf(null)).toBeNull()
    expect(resultOf({ ui: "map" })).toBeNull()
  })
})
