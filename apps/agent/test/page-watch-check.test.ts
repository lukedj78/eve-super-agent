import { describe, expect, it } from "vitest"

import {
  firstPrice,
  judgeWatch,
  watchAddress,
} from "../agent/lib/page-watch-check.ts"

// E10: what a watch check concludes from the page's words, with no browser and no model.

const page = (text: string) => ({ title: "Store", text })

describe("watch checks", () => {
  it("reads the address a person wrote", () => {
    expect(watchAddress("shop.example.com/chair")).toBe(
      "https://shop.example.com/chair"
    )
    expect(watchAddress("http://shop.example.com")).toBe(
      "http://shop.example.com/"
    )
    expect(watchAddress("the new chair")).toBeNull()
  })

  it("reads prices as people write them", () => {
    expect(firstPrice("Now only €1.299,00 with delivery")).toEqual({
      shown: "€1.299,00",
      value: 1299,
    })
    expect(firstPrice("Price: 112 EUR")?.value).toBe(112)
    expect(firstPrice("$1,299.50 today")?.value).toBe(1299.5)
    expect(firstPrice("No prices here")).toBeNull()
  })

  it("fires a price watch under or above its number", () => {
    const watch = { kind: "price" as const, fingerprint: null }
    expect(
      judgeWatch({ ...watch, condition: "under €120" }, page("Chair €112"))
    ).toMatchObject({ met: true, last: "€112" })
    expect(
      judgeWatch({ ...watch, condition: "under €120" }, page("Chair €135"))
    ).toMatchObject({ met: false, last: "€135" })
    expect(
      judgeWatch({ ...watch, condition: "above 50 EUR" }, page("Chair 60 EUR"))
    ).toMatchObject({ met: true })
  })

  it("fires a stock watch when it can be bought", () => {
    const watch = { kind: "stock" as const, condition: "", fingerprint: null }
    expect(judgeWatch(watch, page("Linen set. Add to cart"))).toMatchObject({
      met: true,
      last: "In stock",
    })
    expect(
      judgeWatch(watch, page("Linen set. Sold out. Add to cart"))
    ).toMatchObject({ met: false, last: "Out of stock" })
  })

  it("fires on a change, or on the condition's words", () => {
    const first = judgeWatch(
      { kind: "custom", condition: "", fingerprint: null },
      page("Tickets soon")
    )
    expect(first.met).toBe(false)
    expect(
      judgeWatch(
        { kind: "custom", condition: "", fingerprint: first.fingerprint },
        page("Tickets soon")
      ).met
    ).toBe(false)
    expect(
      judgeWatch(
        { kind: "custom", condition: "", fingerprint: first.fingerprint },
        page("Tickets on sale")
      )
    ).toMatchObject({ met: true, last: "Changed" })
    expect(
      judgeWatch(
        { kind: "custom", condition: "on sale", fingerprint: null },
        page("Tickets on sale")
      ).met
    ).toBe(true)
  })
})
