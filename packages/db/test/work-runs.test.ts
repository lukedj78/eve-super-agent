import { describe, expect, it } from "vitest"

import { wordCount } from "../src/work-runs.ts"

describe("wordCount", () => {
  it("counts the words of every block, as a reader would", () => {
    expect(
      wordCount([
        { kind: "heading", text: "Why we round in cents" },
        { kind: "paragraph", text: "Totals were off by one cent — now they're right, in 3 places." },
      ])
    ).toBe(5 + 12)
  })
  it("is zero for an empty piece", () => {
    expect(wordCount([])).toBe(0)
    expect(wordCount([{ kind: "paragraph", text: " — " }])).toBe(0)
  })
})
