import { describe, expect, it } from "vitest"

import { signInCodeOf } from "../src/text-sign-in.ts"

// The words that make a text a sign-in (A4): without them, a six-digit number in a message is only a message.

describe("signInCodeOf", () => {
  it("reads the code after the words, however it is spaced", () => {
    expect(signInCodeOf("SIGN IN 482913")).toBe("482913")
    expect(signInCodeOf("sign in: 482 913")).toBe("482913")
    expect(signInCodeOf("Sign-in 482-913.")).toBe("482913")
    expect(signInCodeOf("  accedi 482913 ")).toBe("482913")
    expect(signInCodeOf("login 482913")).toBe("482913")
  })

  it("ignores a number in any other message", () => {
    expect(signInCodeOf("482913")).toBeNull()
    expect(signInCodeOf("Where is order 482913?")).toBeNull()
    expect(signInCodeOf("sign in 48291")).toBeNull()
    expect(signInCodeOf("sign in 482913 please")).toBeNull()
    expect(signInCodeOf("please sign in 482913")).toBeNull()
  })
})
