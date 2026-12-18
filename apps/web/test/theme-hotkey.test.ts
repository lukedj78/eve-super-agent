import { describe, expect, it } from "vitest"

import { isThemeHotkey } from "../lib/theme-hotkey"

const base = {
  key: "d",
  defaultPrevented: false,
  repeat: false,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
}

describe("isThemeHotkey", () => {
  it("accepts d and D", () => {
    expect(isThemeHotkey(base)).toBe(true)
    expect(isThemeHotkey({ ...base, key: "D" })).toBe(true)
  })

  it("does not throw when key is undefined (autofill)", () => {
    expect(isThemeHotkey({ ...base, key: undefined as unknown as string })).toBe(false)
  })

  it("ignores other keys, modifiers, repeats and prevented events", () => {
    expect(isThemeHotkey({ ...base, key: "x" })).toBe(false)
    expect(isThemeHotkey({ ...base, metaKey: true })).toBe(false)
    expect(isThemeHotkey({ ...base, ctrlKey: true })).toBe(false)
    expect(isThemeHotkey({ ...base, altKey: true })).toBe(false)
    expect(isThemeHotkey({ ...base, repeat: true })).toBe(false)
    expect(isThemeHotkey({ ...base, defaultPrevented: true })).toBe(false)
  })
})
