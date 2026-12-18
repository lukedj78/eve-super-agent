import { describe, expect, it } from "vitest"

import { serviceFigures, statisticsOf } from "../src/service.ts"

describe("statisticsOf", () => {
  it("gives the figures of a list", () => {
    expect(statisticsOf([12, 18, 9, 31])).toEqual({
      count: 4,
      mean: 17.5,
      median: 15,
      min: 9,
      max: 31,
      stdDev: 8.44,
    })
  })
  it("refuses an empty list or something that is not a number", () => {
    expect(statisticsOf([])).toBeNull()
    expect(statisticsOf([1, Number.NaN])).toBeNull()
    expect(statisticsOf("1, 2")).toBeNull()
  })
})

describe("serviceFigures", () => {
  const now = new Date("2026-12-18T12:00:00Z")
  const at = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
  it("counts answered checks over all, and the slowest answers of the hour", () => {
    const figures = serviceFigures(
      [
        { id: "a", at: at(5), latencyMs: 120, result: "ok" },
        { id: "b", at: at(10), latencyMs: 900, result: "slow" },
        { id: "c", at: at(15), latencyMs: null, result: "failed" },
        { id: "d", at: at(200), latencyMs: 3000, result: "slow" },
      ],
      now
    )
    expect(figures.uptime).toBe(0.75)
    expect(figures.p95Ms).toBe(900)
  })
  it("has no figures without checks", () => {
    expect(serviceFigures([], now)).toEqual({ uptime: null, p95Ms: null })
  })
})
