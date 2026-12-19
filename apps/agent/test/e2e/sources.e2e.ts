import {
  addSource,
  claimSourcesToSync,
  KnowledgeInputError,
  listDocuments,
  listRecentCitations,
  listSources,
  type ReadPage,
} from "@eve-super-agent/db"
import { Client } from "eve/client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { syncSource } from "../../agent/lib/source-sync.ts"
import { APP_URL, createPeople, type Person, SECRET } from "./harness.ts"
import { startAgent, startDatabase } from "./stack.ts"

// Company sources (F6), end to end: the schedule's sync reads a help centre into the knowledge base (a stand-in for
// the web, since the real reader only calls public addresses), and an answer drawn from it is kept as its citation.

const HELP = "https://help.example.test/docs/"
let site: Record<string, ReadPage> = {}
const page = (url: string, text: string, links: string[] = []): ReadPage => ({
  url,
  title: text.split(" ")[0]!,
  text,
  bytes: text.length,
  links,
})
const read = async (address: string) => {
  const found = site[address]
  if (!found) throw new KnowledgeInputError("unreachable")
  return found
}

let database: Awaited<ReturnType<typeof startDatabase>>
let agent: Awaited<ReturnType<typeof startAgent>>
let alice: Person // owner of Alpha
let carol: Person // member of Alpha
let alpha: string

beforeAll(async () => {
  database = await startDatabase()
  const people = createPeople(database.db)
  alice = await people.signIn("alice@alpha.test")
  carol = await people.signIn("carol@alpha.test")
  alpha = await people.createWorkspace(alice, "Alpha")
  await people.addMember(alpha, carol)
  await people.setActive(carol, alpha)
  agent = await startAgent({
    name: "sources-eval",
    fixture: new URL("./context-agent.ts", import.meta.url),
    databaseUrl: database.url,
    secret: SECRET,
    appUrl: APP_URL,
  })
}, 180_000)

afterAll(async () => {
  await agent?.stop()
  await database?.stop()
})

describe("company sources (F6)", () => {
  it("reads a help centre's pages under its address, and only when it is due", async () => {
    site = {
      [HELP]: page(HELP, "Help centre home", [
        `${HELP}refunds`,
        `${HELP}credit`,
        "https://help.example.test/about",
      ]),
      [`${HELP}refunds`]: page(
        `${HELP}refunds`,
        "Refunds QUOKKA-REFUND are open for 30 days from delivery.",
        [`${HELP}shipping`]
      ),
      [`${HELP}credit`]: page(`${HELP}credit`, "Credit never expires."),
      [`${HELP}shipping`]: page(`${HELP}shipping`, "Shipping takes two days."),
      "https://help.example.test/about": page(
        "https://help.example.test/about",
        "About us"
      ),
    }
    await addSource(database.db, alpha, alice.userId, {
      kind: "helpdesk",
      name: "Help centre",
      location: HELP,
      audience: "everyone",
    })
    const [source, ...more] = await claimSourcesToSync(database.db)
    expect(more).toHaveLength(0)
    expect(await syncSource(database.db, source!, read)).toEqual({ items: 4 })
    const [row] = await listSources(database.db, alpha)
    expect(row).toMatchObject({ status: "synced", items: 4, lastError: null })
    const docs = await listDocuments(database.db, {
      organizationId: alpha,
      userId: carol.userId,
      role: "member",
    })
    expect(docs.map((d) => d.title).sort()).toEqual([
      "Credit",
      "Help",
      "Refunds",
      "Shipping",
    ])
    // Read a moment ago: not due again.
    expect(await claimSourcesToSync(database.db)).toHaveLength(0)
  })

  it("keeps what Eve quotes from it as a citation, for the person who asked", async () => {
    const client = new Client({
      baseUrl: agent.base,
      headers: { cookie: alice.cookie },
    })
    const { delivery } = await client.sessions.create({
      message: `CALL ${JSON.stringify({ name: "search_knowledge", input: { question: "QUOKKA-REFUND refunds" } })}`,
    })
    await delivery.result()
    const citations = await listRecentCitations(database.db, alpha)
    expect(citations[0]).toMatchObject({
      source: "Help centre",
      place: "Refunds",
      askedBy: "Person",
    })
    expect(citations[0]?.quote).toContain("QUOKKA-REFUND")
  }, 60_000)

  it("says why a source cannot be read", async () => {
    await addSource(database.db, alpha, alice.userId, {
      kind: "website",
      name: "Old site",
      location: "https://gone.example.test/",
      audience: "managers",
    })
    const [source] = await claimSourcesToSync(database.db)
    expect(await syncSource(database.db, source!, read)).toEqual({
      error: "The site did not answer.",
    })
    const old = (await listSources(database.db, alpha)).find(
      (s) => s.name === "Old site"
    )
    expect(old).toMatchObject({
      status: "error",
      lastError: "The site did not answer.",
    })
  })
})
