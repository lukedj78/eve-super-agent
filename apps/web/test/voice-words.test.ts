import { describe, expect, it } from "vitest"

import { choiceOf } from "../lib/voice/words"

describe("the words a call listens for (C2)", () => {
  it("takes one of the two words, in English or Italian, however it is written", () => {
    expect(choiceOf("Approve.")).toBe("approve")
    expect(choiceOf(" approva! ")).toBe("approve")
    expect(choiceOf("REJECT")).toBe("reject")
    expect(choiceOf("Rifiuta")).toBe("reject")
  })

  it("asks again for anything else", () => {
    expect(choiceOf("maybe")).toBeNull()
    expect(choiceOf("yes approve it")).toBeNull()
    expect(choiceOf("")).toBeNull()
    expect(choiceOf(undefined)).toBeNull()
  })
})
