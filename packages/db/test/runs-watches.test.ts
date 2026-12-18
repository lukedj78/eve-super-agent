import { describe, expect, it } from "vitest"

import { watchKindOf } from "../src/page-watches.ts"
import { hostOf } from "../src/runs.ts"

describe("hostOf", () => {
  it("keeps the host of a web address, without www", () => {
    expect(hostOf("https://www.energy.example/billing")).toBe("energy.example")
    expect(hostOf("rooms.example/book")).toBe("rooms.example")
  })
  it("is null for words and other schemes", () => {
    expect(hostOf("Linen duvet set, sage")).toBeNull()
    expect(hostOf("ftp://files.example/a")).toBeNull()
    expect(hostOf("localhost")).toBeNull()
  })
})

describe("watchKindOf", () => {
  it("reads a price, a stock level or any change from the words", () => {
    expect(watchKindOf("Flight AMS to LIS", "Price below €120")).toBe("price")
    expect(watchKindOf("Linen duvet set", "Back in stock")).toBe("stock")
    expect(watchKindOf("Divano Ikea", "Torna disponibile")).toBe("stock")
    expect(watchKindOf("https://news.example/jobs", "")).toBe("custom")
  })
})
