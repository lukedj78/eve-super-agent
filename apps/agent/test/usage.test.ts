import { describe, expect, it } from "vitest"

import { priceOf, spokenText } from "../agent/lib/usage"

describe("usage", () => {
  it("prices a model by its list price, the most specific name first", () => {
    expect(priceOf("anthropic/claude-opus-5-5")).toEqual({
      input: 4,
      output: 20,
    })
    expect(priceOf("claude-opus-5")).toEqual({ input: 5, output: 25 })
    expect(priceOf("claude-sonnet-5.5")).toEqual({ input: 2, output: 10 })
    expect(priceOf("eve-mock/model")).toBeNull()
    expect(priceOf(undefined)).toBeNull()
  })

  it("reads what the person wrote out of a channel's envelope", () => {
    expect(
      spokenText(
        "<slack_message>\n<sender>\nid: U0BOB\n</sender>\n<content>\n<@U0EVE> Plan the launch\n</content>\n</slack_message>"
      )
    ).toBe("Plan the launch")
    expect(spokenText("  Plain   words ")).toBe("Plain words")
  })
})
