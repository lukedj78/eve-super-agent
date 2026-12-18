import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Mem0 behind the memory (T-18), against a stand-in that answers like Mem0's API reference: no network, no key.

const db = {
  recallMemories: vi.fn(),
  getMemorySettings: vi.fn(),
  addPersonalMemories: vi.fn(),
  deletePersonalMemory: vi.fn(),
  listPersonalMemories: vi.fn(),
  addTeamMemory: vi.fn(),
  dataAccessFor: vi.fn(),
}
vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
  ...db,
}))

const {
  mem0Settings,
  mem0UserId,
  mem0Client,
  personalIndex,
  rankFacts,
  syncFacts,
  turnQuery,
  SYNC_TTL_MS,
} = await import("../agent/lib/mem0")
const { workspaceMemory } = await import("../agent/lib/workspace-memory")

const fact = (id: string, text: string) => ({
  id,
  text,
  category: "preferences" as const,
  source: "you" as const,
  sourceLabel: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
})

type Stored = {
  id: string
  memory: string
  user_id: string
  metadata?: Record<string, unknown>
}

/** A stand-in Mem0: add, search (by shared words), list in pages and delete, with the calls kept to look at. */
function standIn({ failSearch = false } = {}) {
  const store: Stored[] = []
  const calls: {
    method: string
    path: string
    auth: string
    body: Record<string, unknown> | undefined
  }[] = []
  let next = 0
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    const { pathname, searchParams } = new URL(url)
    const headers = init.headers as Record<string, string>
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    calls.push({
      method: init.method ?? "GET",
      path: pathname,
      auth: headers.Authorization ?? "",
      body,
    })
    const json = (value: unknown, status = 200) =>
      new Response(JSON.stringify(value), { status })
    if (headers.Authorization !== "Token test-key")
      return json({ error: "no" }, 401)
    if (pathname === "/v3/memories/add/") {
      const memory = {
        id: `mem-${++next}`,
        memory: body.messages[0].content,
        user_id: body.user_id,
        metadata: body.metadata,
      }
      store.push(memory)
      return json({
        results: [{ id: memory.id, event: "ADD", data: memory }],
      })
    }
    if (pathname === "/v3/memories/search/") {
      if (failSearch) return json({ error: "down" }, 503)
      const words = String(body.query).toLowerCase().split(/\W+/)
      return json({
        results: store
          .filter((m) => m.user_id === body.filters.user_id)
          .filter((m) =>
            words.some((w) => w && m.memory.toLowerCase().includes(w))
          ),
      })
    }
    if (pathname === "/v3/memories/") {
      const page = Number(searchParams.get("page"))
      const size = 2 // small pages, so paging is exercised
      const mine = store.filter((m) => m.user_id === body.filters.user_id)
      return json({
        count: mine.length,
        next: page * size < mine.length ? "more" : null,
        results: mine.slice((page - 1) * size, page * size),
      })
    }
    const removed = /^\/v1\/memories\/([^/]+)\/$/.exec(pathname)
    if (removed && init.method === "DELETE") {
      const at = store.findIndex((m) => m.id === removed[1])
      if (at < 0) return json({ error: "Memory not found!" }, 404)
      store.splice(at, 1)
      return json({ message: "Memory deleted successfully!" })
    }
    return json({ error: "unknown" }, 404)
  })
  return { store, calls, fetcher }
}

const settings = { apiKey: "test-key", baseUrl: "https://mem0.test" }
const user = mem0UserId("org-a", "u1")

describe("turning Mem0 on", () => {
  it("is off by default, and needs both the switch and the key", () => {
    expect(mem0Settings({})).toBeNull()
    expect(mem0Settings({ MEM0_API_KEY: "k" })).toBeNull()
    expect(mem0Settings({ EVE_MEMORY_PROVIDER: "mem0" })).toBeNull()
    expect(
      mem0Settings({ EVE_MEMORY_PROVIDER: "mem0", MEM0_API_KEY: "k" })
    ).toEqual({ apiKey: "k", baseUrl: "https://api.mem0.ai" })
    expect(
      mem0Settings({
        EVE_MEMORY_PROVIDER: "Mem0",
        MEM0_API_KEY: " k ",
        MEM0_BASE_URL: "https://eu.mem0.test/",
      })
    ).toEqual({ apiKey: "k", baseUrl: "https://eu.mem0.test" })
  })

  it("keeps the same person apart in two workspaces", () => {
    expect(mem0UserId("org-a", "u1")).not.toBe(mem0UserId("org-b", "u1"))
  })
})

describe("the Mem0 client", () => {
  it("speaks Mem0's API: Token auth, facts stored as written, searches by person", async () => {
    const mem0 = standIn()
    const client = mem0Client(settings, mem0.fetcher)
    await client.add(user, { id: "f1", text: "Prefers short answers" })
    expect(mem0.calls[0]).toMatchObject({
      method: "POST",
      path: "/v3/memories/add/",
      auth: "Token test-key",
      body: {
        user_id: user,
        infer: false,
        metadata: { factId: "f1" },
      },
    })
    const hits = await client.search(user, "short")
    expect(hits.map((h) => h.memory)).toEqual(["Prefers short answers"])
    expect(mem0.calls[1]!.body).toMatchObject({ filters: { user_id: user } })
    expect(await client.search(mem0UserId("org-b", "u1"), "short")).toEqual([])
  })

  it("says only the status when Mem0 refuses", async () => {
    const client = mem0Client(
      { ...settings, apiKey: "wrong" },
      standIn().fetcher
    )
    await expect(client.search(user, "x")).rejects.toThrow("Mem0 answered 401")
  })
})

describe("keeping Mem0 in step with the database", () => {
  it("drops what was forgotten, changed or not ours, and adds what is missing", async () => {
    const mem0 = standIn()
    const client = mem0Client(settings, mem0.fetcher)
    await client.add(user, { id: "f1", text: "Prefers short answers" })
    await client.add(user, { id: "f2", text: "Lives in Turin" })
    await client.add(user, { id: "f3", text: "Old wording" })
    await client.add(user, { id: "f1", text: "Prefers short answers" })
    mem0.store.push({ id: "foreign", memory: "Not from here", user_id: user })
    const result = await syncFacts(client, user, [
      { id: "f1", text: "Prefers short answers" },
      { id: "f3", text: "New wording" },
      { id: "f4", text: "Leads the design team" },
    ])
    expect(result).toEqual({ added: 2, removed: 4 })
    expect(
      mem0.store.map((m) => [m.metadata?.factId, m.memory]).sort()
    ).toEqual([
      ["f1", "Prefers short answers"],
      ["f3", "New wording"],
      ["f4", "Leads the design team"],
    ])
  })
})

describe("ranking a person's facts", () => {
  it("puts the relevant ones first and never shows a fact the database no longer holds", () => {
    const facts = [fact("a", "A"), fact("b", "B"), fact("c", "C")]
    const ranked = rankFacts(facts, [
      { id: "m1", memory: "C", metadata: { factId: "c" } },
      { id: "m2", memory: "gone", metadata: { factId: "deleted" } },
      { id: "m3", memory: "no id" },
      { id: "m4", memory: "C", metadata: { factId: "c" } },
    ])
    expect(ranked.map((f) => f.id)).toEqual(["c", "a", "b"])
  })

  it("reads the words of the turn's user messages only", () => {
    expect(
      turnQuery([
        { role: "system", content: "secret" },
        { role: "user", content: "What time" },
        {
          role: "user",
          content: [
            { type: "text", text: "is standup?" },
            { type: "image", image: "x" },
          ],
        },
        { role: "assistant", content: "no" },
      ])
    ).toBe("What time\nis standup?")
  })

  it("syncs at most once a while, and falls back to newest first when Mem0 fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    let now = 0
    const mem0 = standIn({ failSearch: true })
    const index = personalIndex(settings, mem0.fetcher, () => now)!
    const facts = [fact("a", "Prefers tea"), fact("b", "Works from Milan")]
    expect((await index.rank(user, facts, "Milan")).map((f) => f.id)).toEqual([
      "a",
      "b",
    ])
    expect(mem0.store).toHaveLength(2)
    const lists = () =>
      mem0.calls.filter((c) => c.path === "/v3/memories/").length
    const before = lists()
    await index.rank(user, facts, "Milan")
    expect(lists()).toBe(before)
    now += SYNC_TTL_MS
    await index.rank(user, facts, "Milan")
    expect(lists()).toBeGreaterThan(before)
    // The log names the failure, never the key.
    expect(JSON.stringify(error.mock.calls)).not.toContain("test-key")
    error.mockRestore()
  })
})

describe("the workspace memory with Mem0 on", () => {
  type Space = { type: "direct" | "shared"; id: string }
  const ctxFor = (text: string, space?: Space) =>
    ({
      abortSignal: new AbortController().signal,
      session: {
        id: "s1",
        auth: {
          current: {
            principalType: "user",
            principalId: "u1",
            attributes: { tenantId: "org-a", role: "member" },
          },
        },
      },
      conversation: space ? { space } : undefined,
      channel: { kind: "eve" },
      memory: { scope: { key: "k" }, slot: "memory" },
      turn: {
        id: "t1",
        input: [{ role: "user", content: text }],
        sequence: 1,
      },
      messages: [],
      operationId: "op",
    }) as never

  beforeEach(() => {
    process.env.DATABASE_URL = "postgres://test"
    db.recallMemories.mockResolvedValue({
      person: [fact("a", "Prefers tea"), fact("b", "Works from Milan")],
      team: [],
    })
    db.getMemorySettings.mockResolvedValue({ save: true, askFirst: false })
    db.dataAccessFor.mockResolvedValue({
      documents: "own",
      wiki: "own",
      library: "own",
      tasks: "own",
      "team-memory": "read",
    })
  })
  afterEach(() => {
    vi.clearAllMocks()
    delete process.env.DATABASE_URL
  })

  it("recalls the facts the turn is about first", async () => {
    const mem0 = standIn()
    const memory = workspaceMemory(personalIndex(settings, mem0.fetcher))
    const result = await memory.recall["turn.started"](
      ctxFor("Where in Milan should we meet?")
    )
    const text = JSON.stringify(result)
    expect(text.indexOf("Works from Milan")).toBeLessThan(
      text.indexOf("Prefers tea")
    )
  })

  it("sends nothing about the person to Mem0 in a channel other people read", async () => {
    const mem0 = standIn()
    const memory = workspaceMemory(personalIndex(settings, mem0.fetcher))
    await memory.recall["turn.started"](
      ctxFor("Milan", { type: "shared", id: "C1" })
    )
    expect(mem0.fetcher).not.toHaveBeenCalled()
  })

  it("indexes what Eve saves, and drops what Eve forgets at once", async () => {
    const mem0 = standIn()
    const memory = workspaceMemory(personalIndex(settings, mem0.fetcher))
    db.addPersonalMemories.mockResolvedValue([fact("c", "Likes jazz")])
    db.deletePersonalMemory.mockResolvedValue(true)
    db.listPersonalMemories.mockResolvedValue([])
    const tools = (await memory.tools!(ctxFor("hi")))! as Record<
      string,
      { execute: (input: unknown, ctx: unknown) => Promise<unknown> }
    >
    await tools.remember!.execute(
      { text: "Likes jazz", category: "preferences" },
      {}
    )
    expect(mem0.store.map((m) => m.memory)).toEqual(["Likes jazz"])
    await tools.forget!.execute({ id: "c" }, {})
    expect(mem0.store).toEqual([])
  })

  it("still saves when Mem0 is down: the database is the record", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const memory = workspaceMemory(
      personalIndex({ ...settings, apiKey: "wrong" }, standIn().fetcher)
    )
    db.addPersonalMemories.mockResolvedValue([fact("c", "Likes jazz")])
    const tools = (await memory.tools!(ctxFor("hi")))! as Record<
      string,
      { execute: (input: unknown, ctx: unknown) => Promise<unknown> }
    >
    expect(
      await tools.remember!.execute(
        { text: "Likes jazz", category: "preferences" },
        {}
      )
    ).toMatchObject({ saved: true })
    error.mockRestore()
  })
})
