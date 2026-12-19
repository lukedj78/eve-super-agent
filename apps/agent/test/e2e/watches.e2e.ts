import {
  createPageWatch,
  KnowledgeInputError,
  listPageWatchAlerts,
  listPageWatches,
  type ReadPage,
  watchesDue,
} from "@eve-super-agent/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { checkWatch } from "../../agent/lib/page-watch-check.ts"
import { createPeople, type Person } from "./harness.ts"
import { startDatabase } from "./stack.ts"

// Watches on Eve's schedule (E10), against a real database and a stand-in for the web (the real reader only calls
// public addresses): a watch is due on its interval, fires once when its condition starts to hold, and tells the
// person when its page fails twice in a row. Another person's watches are theirs alone.

let pages: Record<string, string> = {}
const read = async (address: string): Promise<ReadPage> => {
  const text = pages[address]
  if (text === undefined) throw new KnowledgeInputError("unreachable")
  return { url: address, title: "Shop", text, bytes: text.length, links: [] }
}

let database: Awaited<ReturnType<typeof startDatabase>>
let alice: Person
let bob: Person
let alpha: string
let beta: string

beforeAll(async () => {
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
}, 180_000)

afterAll(async () => {
  await database?.stop()
})

const CHAIR = "https://shop.example.test/chair"
const SHOES = "https://shoes.example.test/runner"

describe("watches on the schedule", () => {
  it("checks what is due, fires once, and says when a page keeps failing", async () => {
    const db = database.db
    const start = new Date("2026-12-18T08:00:00Z")
    const chair = await createPageWatch(
      db,
      alpha,
      alice.userId,
      { what: CHAIR, condition: "under €120", every: "hour" },
      start
    )
    const shoes = await createPageWatch(
      db,
      beta,
      bob.userId,
      { what: SHOES, condition: "back in stock", every: "day" },
      start
    )
    // Words, not an address: nothing to read, never due.
    await createPageWatch(
      db,
      alpha,
      alice.userId,
      { what: "the new office chair", every: "day" },
      start
    )

    pages = { [CHAIR]: "Office chair €135", [SHOES]: "Runner. Sold out" }
    let due = await watchesDue(db, start)
    expect(due.map((watch) => watch.id).sort()).toEqual([chair, shoes].sort())
    for (const watch of due) await checkWatch(db, watch, read, start)

    const mine = await listPageWatches(db, alpha, alice.userId)
    expect(mine.find((watch) => watch.id === chair)).toMatchObject({
      state: "active",
      last: "€135",
    })
    expect(await listPageWatches(db, beta, bob.userId)).toMatchObject([
      { id: shoes, state: "active", last: "Out of stock" },
    ])

    // An hour on: the hourly watch is due again, the daily one is not. The price drops: one alert.
    const hour = new Date(start.getTime() + 61 * 60_000)
    pages[CHAIR] = "Office chair €112"
    due = await watchesDue(db, hour)
    expect(due.map((watch) => watch.id)).toEqual([chair])
    await checkWatch(db, due[0]!, read, hour)
    // Still under the next hour: no second alert.
    const twoHours = new Date(hour.getTime() + 61 * 60_000)
    await checkWatch(db, (await watchesDue(db, twoHours))[0]!, read, twoHours)
    let alerts = await listPageWatchAlerts(db, alpha, alice.userId)
    expect(alerts.map((alert) => alert.detail)).toEqual(["€112, under €120"])
    expect(
      (await listPageWatches(db, alpha, alice.userId)).find(
        (watch) => watch.id === chair
      )
    ).toMatchObject({ state: "triggered", last: "€112" })

    // The page stops answering: once is a blip, twice the person hears of it.
    delete pages[CHAIR]
    const three = new Date(twoHours.getTime() + 61 * 60_000)
    await checkWatch(db, (await watchesDue(db, three))[0]!, read, three)
    expect((await listPageWatchAlerts(db, alpha, alice.userId)).length).toBe(1)
    const four = new Date(three.getTime() + 61 * 60_000)
    await checkWatch(db, (await watchesDue(db, four))[0]!, read, four)
    alerts = await listPageWatchAlerts(db, alpha, alice.userId)
    expect(alerts[0]?.detail).toBe("The page did not answer twice in a row")
    // Bob's watch heard nothing of Alice's.
    expect(await listPageWatchAlerts(db, beta, bob.userId)).toEqual([])
  })
})
