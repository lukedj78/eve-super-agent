import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { listServiceChecks, recordServiceCheck } from "@eve-super-agent/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { checkService } from "../../agent/lib/service-check.ts"
import { createPeople } from "./harness.ts"
import { startDatabase } from "./stack.ts"

// The service check on Eve's schedule (E12), against a real database and a stand-in for the app's address: each
// workspace without a recent check gets one, a service still starting records nothing, and one that does not answer
// is a failed check.

let database: Awaited<ReturnType<typeof startDatabase>>
let server: Server
let base: string
let health: { status: number; body: unknown } = {
  status: 200,
  body: { status: "ready" },
}
let alpha: string
let beta: string

beforeAll(async () => {
  server = createServer((request, response) => {
    response.statusCode = request.url === "/eve/v1/health" ? health.status : 404
    response.setHeader("content-type", "application/json")
    response.end(JSON.stringify(health.body))
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  database = await startDatabase()
  const people = createPeople(database.db)
  const alice = await people.signIn("alice@alpha.test")
  const bob = await people.signIn("bob@beta.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  beta = await people.createWorkspace(bob, "Beta")
}, 180_000)

afterAll(async () => {
  await database?.stop()
  await new Promise((resolve) => server?.close(resolve))
})

describe("the scheduled service check (E12)", () => {
  it("checks each workspace whose last check is old, and not one checked a moment ago", async () => {
    const now = new Date()
    await recordServiceCheck(
      database.db,
      beta,
      100,
      new Date(now.getTime() - 60_000)
    )
    const run = await checkService(database.db, base, now)
    expect(run).toEqual({ waking: false, recorded: 1 })
    const [check] = await listServiceChecks(database.db, alpha, now)
    expect(check?.result).toBe("ok")
    expect(await listServiceChecks(database.db, beta, now)).toHaveLength(1)
  })

  it("records nothing while the service is starting, and a failure when it does not answer", async () => {
    const later = new Date(Date.now() + 10 * 60_000)
    health = { status: 503, body: { status: "starting" } }
    expect(await checkService(database.db, base, later)).toEqual({
      waking: true,
      recorded: 0,
    })
    health = { status: 500, body: {} }
    expect(await checkService(database.db, base, later)).toEqual({
      waking: false,
      recorded: 2,
    })
    const [check] = await listServiceChecks(database.db, alpha, later)
    expect(check).toMatchObject({ result: "failed", latencyMs: null })
  })
})
