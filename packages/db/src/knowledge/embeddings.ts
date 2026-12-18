import { EMBEDDING_DIMENSIONS } from "../schema/knowledge.ts"

// The embedding provider is an interface, chosen by environment variables, so the product names no vendor and a test or
// a demo never spends anything:
//   KNOWLEDGE_EMBEDDINGS=off (or unset)  no embeddings: documents are still indexed, and retrieval is by keyword only;
//   KNOWLEDGE_EMBEDDINGS=local           the hashing embedder below: free, offline, deterministic; for development and
//                                        tests, it matches words, not meaning;
//   KNOWLEDGE_EMBEDDINGS=openai-compatible with KNOWLEDGE_EMBEDDINGS_URL (the API's base, ending in /v1),
//                                        KNOWLEDGE_EMBEDDINGS_MODEL and KNOWLEDGE_EMBEDDINGS_KEY: any service that speaks the
//                                        OpenAI embeddings API and can return EMBEDDING_DIMENSIONS dimensions (the AI
//                                        Gateway, OpenAI, Mistral, a local server). Each call is paid by whoever owns the key.

export type EmbeddingProvider = {
  /** Stored with every passage, so a change of model shows and the documents are indexed again. */
  readonly model: string
  readonly dimensions: number
  embed(texts: string[]): Promise<number[][]>
}

export type EmbeddingsMode = "off" | "local" | "openai-compatible"

function hash(text: string): number {
  // FNV-1a, 32 bits.
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Words for the local embedder: lower case, letters and digits, accents kept. */
export function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

/**
 * A free embedder with no model: each word and each pair of neighbouring words lands on a dimension chosen by its
 * hash, signed by another bit of it, and the vector is scaled to length one. Two texts that share words point the same
 * way. It knows nothing of meaning ("refund" and "money back" are strangers): it stands in for a real model in tests,
 * demos and development.
 */
export function localEmbeddings(
  dimensions = EMBEDDING_DIMENSIONS
): EmbeddingProvider {
  return {
    model: "local-hashing-v1",
    dimensions,
    async embed(texts) {
      return texts.map((text) => {
        const vector = new Array<number>(dimensions).fill(0)
        const list = words(text)
        const add = (term: string, weight: number) => {
          const h = hash(term)
          vector[h % dimensions]! += h & 0x80000000 ? -weight : weight
        }
        list.forEach((word, i) => {
          add(word, 1)
          if (i > 0) add(`${list[i - 1]} ${word}`, 0.5)
        })
        const length = Math.hypot(...vector)
        return length ? vector.map((v) => v / length) : vector
      })
    },
  }
}

/** Any API that speaks OpenAI's `POST /embeddings`. Asks for EMBEDDING_DIMENSIONS dimensions and checks it got them. */
export function openAiCompatibleEmbeddings(options: {
  url: string
  model: string
  key: string
  dimensions?: number
  fetch?: typeof fetch
}): EmbeddingProvider {
  const dimensions = options.dimensions ?? EMBEDDING_DIMENSIONS
  const send = options.fetch ?? fetch
  const endpoint = `${options.url.replace(/\/+$/, "")}/embeddings`
  return {
    model: options.model,
    dimensions,
    async embed(texts) {
      const out: number[][] = []
      // Batches of 64 keep each request small for every provider.
      for (let i = 0; i < texts.length; i += 64) {
        const batch = texts.slice(i, i + 64)
        const response = await send(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${options.key}`,
          },
          body: JSON.stringify({
            model: options.model,
            input: batch,
            dimensions,
          }),
        })
        if (!response.ok)
          throw new Error(`Embeddings request failed (${response.status})`)
        const json = (await response.json()) as {
          data: { index: number; embedding: number[] }[]
        }
        const sorted = [...json.data].sort((a, b) => a.index - b.index)
        for (const item of sorted) {
          if (item.embedding.length !== dimensions)
            throw new Error(
              `The embedding model returned ${item.embedding.length} dimensions, not ${dimensions}`
            )
          out.push(item.embedding)
        }
      }
      return out
    },
  }
}

export type EmbeddingsConfig =
  | { mode: "off" }
  | { mode: "local"; model: string }
  | { mode: "openai-compatible"; model: string; url: string }
  /** Asked for, but a variable is missing: indexing goes on by keyword, and the settings page says what is missing. */
  | { mode: "incomplete"; missing: string[] }

type Env = Record<string, string | undefined>

/** What the environment asks for, without secrets: for the settings page (N9). */
export function embeddingsConfig(env: Env = process.env): EmbeddingsConfig {
  const mode = (env.KNOWLEDGE_EMBEDDINGS ?? "off").trim().toLowerCase()
  if (mode === "local") return { mode: "local", model: "local-hashing-v1" }
  if (mode === "openai-compatible") {
    const missing = [
      "KNOWLEDGE_EMBEDDINGS_URL",
      "KNOWLEDGE_EMBEDDINGS_MODEL",
      "KNOWLEDGE_EMBEDDINGS_KEY",
    ].filter((name) => !env[name]?.trim())
    if (missing.length) return { mode: "incomplete", missing }
    return {
      mode: "openai-compatible",
      model: env.KNOWLEDGE_EMBEDDINGS_MODEL!.trim(),
      url: env.KNOWLEDGE_EMBEDDINGS_URL!.trim(),
    }
  }
  return { mode: "off" }
}

/** The provider the environment configures, or null for keyword-only retrieval. */
export function embeddingsFromEnv(
  env: Env = process.env
): EmbeddingProvider | null {
  const config = embeddingsConfig(env)
  if (config.mode === "local") return localEmbeddings()
  if (config.mode === "openai-compatible")
    return openAiCompatibleEmbeddings({
      url: config.url,
      model: config.model,
      key: env.KNOWLEDGE_EMBEDDINGS_KEY!.trim(),
    })
  return null
}
