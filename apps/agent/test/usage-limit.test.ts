import { describe, expect, it } from "vitest"

import { USAGE_LIMIT, usageLimitReached } from "../agent/lib/usage-limit"

// When a chat pauses to ask Continue or Stop (B2): only this window's new input, output and cost count.

const usage = (over: Partial<Record<string, number>> = {}) => ({
  inputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  outputTokens: 0,
  ...over,
})
const check = (window: ReturnType<typeof usage>) =>
  usageLimitReached({ total: window, window })

describe("usageLimitReached", () => {
  it("lets an ordinary chat go on", () => {
    expect(check(usage({ inputTokens: 200_000, outputTokens: 8_000 }))).toBe(
      false
    )
  })

  it("does not count history the provider replays from its cache", () => {
    expect(
      check(
        usage({
          inputTokens: USAGE_LIMIT.inputTokens + 500_000,
          cacheReadTokens: 1_000_000,
        })
      )
    ).toBe(false)
  })

  it("asks at the new input, output or cost limit", () => {
    expect(check(usage({ inputTokens: USAGE_LIMIT.inputTokens }))).toBe(true)
    expect(check(usage({ outputTokens: USAGE_LIMIT.outputTokens }))).toBe(true)
    expect(check(usage({ costUsd: USAGE_LIMIT.costUsd }))).toBe(true)
  })

  it("reads the window, not the session's total, so Continue starts afresh", () => {
    expect(
      usageLimitReached({
        total: usage({ inputTokens: USAGE_LIMIT.inputTokens * 3 }),
        window: usage({ inputTokens: 1_000 }),
      })
    ).toBe(false)
  })
})
