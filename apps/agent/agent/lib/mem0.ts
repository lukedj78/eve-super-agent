import type { PersonalMemory } from "@eve-super-agent/db"

// Mem0 behind the same memory (US-4, T-18). Off by default: EVE_MEMORY_PROVIDER=mem0 with MEM0_API_KEY turns it on.
// The workspace's tables stay the record, because the Memory pages (F1 to F3) read and change them: Mem0 is an index of
// a person's own facts that ranks them by what the turn is about, so the facts that matter come first when a long
// memory has to be cut. Team facts never leave the database. A fact forgotten or changed anywhere, on the page too,
// leaves Mem0 at the next sync (at most SYNC_TTL_MS later, or at once when Eve forgets it), and recall only ever shows
// facts the database still holds. Mem0 failing never fails a turn: recall falls back to newest first.
// API as Mem0's reference describes it (December 2026): Token auth, v3 add, search and list, v1 delete.

export const MEM0_BASE_URL = "https://api.mem0.ai"
/** How long a person's index stands before it is compared with their facts again. */
export const SYNC_TTL_MS = 10 * 60_000
/** The most facts a search ranks: the rest follow newest first. */
export const SEARCH_LIMIT = 20
const TIMEOUT_MS = 5_000

type Env = Readonly<Record<string, string | undefined>>
type Fetch = (url: string, init: RequestInit) => Promise<Response>

export type Mem0Settings = { apiKey: string; baseUrl: string }

/** The Mem0 settings, or null when memory stays on the database alone. */
export function mem0Settings(env: Env = process.env): Mem0Settings | null {
  if (env.EVE_MEMORY_PROVIDER?.trim().toLowerCase() !== "mem0") return null
  const apiKey = env.MEM0_API_KEY?.trim()
  if (!apiKey) return null
  return {
    apiKey,
    baseUrl: (env.MEM0_BASE_URL?.trim() || MEM0_BASE_URL).replace(/\/+$/, ""),
  }
}

/** One Mem0 user per person per workspace: the same person in two workspaces has two separate memories. */
export function mem0UserId(tenantId: string, userId: string): string {
  return `eve:${tenantId}:${userId}`
}

export type Mem0Memory = {
  id: string
  memory: string
  metadata?: { factId?: unknown } | null
}

export function mem0Client(settings: Mem0Settings, fetcher: Fetch = fetch) {
  const call = async (path: string, init: RequestInit) => {
    const response = await fetcher(`${settings.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Token ${settings.apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // The status only: Mem0's error body may repeat what was sent.
    if (!response.ok) throw new Error(`Mem0 answered ${response.status}`)
    return response.json() as Promise<unknown>
  }
  const results = (body: unknown): Mem0Memory[] => {
    const list = (body as { results?: unknown })?.results
    return Array.isArray(list)
      ? list.filter(
          (m): m is Mem0Memory =>
            typeof m?.id === "string" && typeof m?.memory === "string"
        )
      : []
  }
  return {
    /** Stores the fact as written (`infer: false`, which Mem0 runs at once), tagged with its id in the database. */
    async add(user: string, fact: Pick<PersonalMemory, "id" | "text">) {
      await call("/v3/memories/add/", {
        method: "POST",
        body: JSON.stringify({
          messages: [{ role: "user", content: fact.text }],
          user_id: user,
          metadata: { factId: fact.id },
          infer: false,
        }),
      })
    },
    async search(user: string, query: string): Promise<Mem0Memory[]> {
      return results(
        await call("/v3/memories/search/", {
          method: "POST",
          body: JSON.stringify({
            query,
            filters: { user_id: user },
            top_k: SEARCH_LIMIT,
          }),
        })
      )
    },
    /** Every memory of the person, page by page. */
    async list(user: string): Promise<Mem0Memory[]> {
      const all: Mem0Memory[] = []
      for (let page = 1; page <= 50; page++) {
        const body = await call(`/v3/memories/?page=${page}&page_size=200`, {
          method: "POST",
          body: JSON.stringify({ filters: { user_id: user } }),
        })
        all.push(...results(body))
        if (!(body as { next?: unknown })?.next) break
      }
      return all
    },
    async remove(id: string) {
      await call(`/v1/memories/${encodeURIComponent(id)}/`, {
        method: "DELETE",
      })
    },
  }
}
export type Mem0Client = ReturnType<typeof mem0Client>

const factIdOf = (memory: Mem0Memory) =>
  typeof memory.metadata?.factId === "string" ? memory.metadata.factId : null

/**
 * Makes the person's Mem0 memories match their facts: what is gone or changed in the database is deleted, what is
 * missing is added. Facts Mem0 holds that did not come from here (no fact id) are deleted too: the database decides.
 */
export async function syncFacts(
  client: Mem0Client,
  user: string,
  facts: readonly Pick<PersonalMemory, "id" | "text">[]
): Promise<{ added: number; removed: number }> {
  const held = await client.list(user)
  const byId = new Map(facts.map((fact) => [fact.id, fact.text]))
  const kept = new Set<string>()
  let removed = 0
  for (const memory of held) {
    const id = factIdOf(memory)
    if (id && byId.get(id) === memory.memory && !kept.has(id)) {
      kept.add(id)
      continue
    }
    await client.remove(memory.id)
    removed++
  }
  const missing = facts.filter((fact) => !kept.has(fact.id))
  for (const fact of missing) await client.add(user, fact)
  return { added: missing.length, removed }
}

/** The person's facts with the ones Mem0 finds relevant first, in its order, then the rest newest first. */
export function rankFacts<T extends { id: string }>(
  facts: readonly T[],
  hits: readonly Mem0Memory[]
): T[] {
  const byId = new Map(facts.map((fact) => [fact.id, fact]))
  const first: T[] = []
  for (const hit of hits) {
    const fact = byId.get(factIdOf(hit) ?? "")
    if (fact && !first.includes(fact)) first.push(fact)
  }
  return [...first, ...facts.filter((fact) => !first.includes(fact))]
}

/** The words of the turn's new user messages: what the search looks for. */
export function turnQuery(
  input: readonly { role: string; content: unknown }[]
): string {
  const parts: string[] = []
  for (const message of input) {
    if (message.role !== "user") continue
    if (typeof message.content === "string") parts.push(message.content)
    else if (Array.isArray(message.content))
      for (const part of message.content)
        if (part?.type === "text" && typeof part.text === "string")
          parts.push(part.text)
  }
  return parts.join("\n").trim().slice(0, 2_000)
}

/**
 * The index a memory provider uses: ranks a person's facts and keeps Mem0 in step. Each call is safe to fail: errors
 * are logged by name only, and the database's facts stand.
 */
export function personalIndex(
  settings: Mem0Settings | null = mem0Settings(),
  fetcher: Fetch = fetch,
  now: () => number = Date.now
) {
  if (!settings) return null
  const client = mem0Client(settings, fetcher)
  const synced = new Map<string, number>()
  const quietly = async <T>(what: string, run: () => Promise<T>) => {
    try {
      return await run()
    } catch (error) {
      console.error(
        `Mem0 ${what} failed:`,
        error instanceof Error ? error.message : "unknown error"
      )
      return undefined
    }
  }
  const sync = (
    user: string,
    facts: readonly Pick<PersonalMemory, "id" | "text">[],
    force = false
  ) => {
    const last = synced.get(user)
    if (!force && last !== undefined && now() - last < SYNC_TTL_MS)
      return Promise.resolve()
    return quietly("sync", async () => {
      await syncFacts(client, user, facts)
      synced.set(user, now())
    })
  }
  return {
    /** Facts for the turn, relevant first. Syncs first when the index is due. */
    async rank<T extends PersonalMemory>(
      user: string,
      facts: readonly T[],
      query: string
    ): Promise<T[]> {
      await sync(user, facts)
      if (!query || facts.length === 0) return [...facts]
      const hits = await quietly("search", () => client.search(user, query))
      return hits ? rankFacts(facts, hits) : [...facts]
    },
    /** A fact Eve just saved. */
    async saved(user: string, fact: Pick<PersonalMemory, "id" | "text">) {
      await quietly("add", () => client.add(user, fact))
    },
    /** The person's facts after Eve forgot one: Mem0 drops it now, not at the next sync. */
    async forgot(
      user: string,
      facts: readonly Pick<PersonalMemory, "id" | "text">[]
    ) {
      await sync(user, facts, true)
    },
  }
}
export type PersonalIndex = NonNullable<ReturnType<typeof personalIndex>>
