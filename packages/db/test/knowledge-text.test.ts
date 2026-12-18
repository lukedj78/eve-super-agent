import { describe, expect, it } from "vitest"

import {
  chunkText,
  contextAround,
  embeddingsConfig,
  embeddingsFromEnv,
  findMentions,
  htmlToText,
  KnowledgeInputError,
  linkFirstMention,
  localEmbeddings,
  openAiCompatibleEmbeddings,
  parseWikilinks,
  readFileText,
  slugify,
} from "../src/knowledge/index.ts"

// The pure parts of the knowledge platform: reading text, cutting passages, wikilinks, and the embedding providers.

const cosine = (a: number[], b: number[]) =>
  a.reduce((sum, v, i) => sum + v * b[i]!, 0)

describe("reading files", () => {
  it("reads text formats and refuses the rest by name", () => {
    const bytes = new TextEncoder().encode("# Refunds\n\nWithin   30 days.")
    expect(readFileText("refunds.md", "text/markdown", bytes)).toBe(
      "# Refunds\n\nWithin 30 days."
    )
    expect(() => readFileText("scan.pdf", "application/pdf", bytes)).toThrow(
      KnowledgeInputError
    )
    expect(() =>
      readFileText("empty.txt", "text/plain", new Uint8Array())
    ).toThrow(/empty/)
  })

  it("keeps the words of an HTML page and drops its scripts", () => {
    expect(
      htmlToText(
        "<h1>Terms</h1><script>alert(1)</script><p>Ships in 2&nbsp;days &amp; free.</p>"
      )
        .replace(/\s+/g, " ")
        .trim()
    ).toBe("Terms Ships in 2 days & free.")
  })
})

describe("cutting passages", () => {
  it("cuts on paragraphs and sentences, repeating a little of the passage before", () => {
    const paragraph = (n: number) =>
      `Paragraph ${n} says something useful about refunds. It has two sentences.`
    const text = Array.from({ length: 30 }, (_, i) => paragraph(i)).join("\n\n")
    const chunks = chunkText(text, 400, 60)
    expect(chunks.length).toBeGreaterThan(5)
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(400)
    // Nothing is lost: every paragraph's number is in some passage.
    for (let i = 0; i < 30; i++)
      expect(chunks.some((c) => c.includes(`Paragraph ${i} `))).toBe(true)
    // Neighbours overlap.
    expect(chunks[1]!.slice(0, 20)).not.toBe(chunks[0]!.slice(0, 20))
  })

  it("cuts a word longer than the size where it must, and returns nothing for blank text", () => {
    expect(chunkText("x".repeat(900), 300, 0)).toEqual([
      "x".repeat(300),
      "x".repeat(300),
      "x".repeat(300),
    ])
    expect(chunkText("   \n\n ")).toEqual([])
  })
})

describe("wikilinks", () => {
  it("reads titles, aliases and headings", () => {
    const body =
      "See [[Refunds]], [[Returns|sending back]] and [[Shipping#Abroad]]. [[ ]]"
    expect(
      parseWikilinks(body).map(({ title, target, label }) => ({
        title,
        target,
        label,
      }))
    ).toEqual([
      { title: "Refunds", target: "refunds", label: "Refunds" },
      { title: "Returns", target: "returns", label: "sending back" },
      { title: "Shipping", target: "shipping", label: "Shipping#Abroad" },
    ])
  })

  it("finds plain mentions on whole words only, outside links", () => {
    const body =
      "Refunds are fast. See [[Refunds]]. No refundsy words. refunds again."
    expect(
      findMentions(body, "Refunds").map((m) => body.slice(m.start, m.end))
    ).toEqual(["Refunds", "refunds"])
    expect(
      linkFirstMention(
        "Our warranty terms apply.",
        "warranty terms",
        "Warranty terms"
      )
    ).toBe("Our [[warranty terms]] apply.")
    expect(
      linkFirstMention("Read the guarantee.", "guarantee", "Warranty terms")
    ).toBe("Read the [[Warranty terms|guarantee]].")
    expect(
      linkFirstMention("Nothing here.", "guarantee", "Warranty terms")
    ).toBeNull()
  })

  it("gives the words around a link, and an address for a title", () => {
    const body = `${"word ".repeat(30)}[[Refunds]]${" more".repeat(30)}`
    const context = contextAround(body, 150, 161, 20)
    expect(context.startsWith("…")).toBe(true)
    expect(context).toContain("[[Refunds]]")
    expect(slugify("Rimborsi è Resi / 2027")).toBe("rimborsi-e-resi-2027")
    expect(slugify("!!!")).toBe("page")
  })
})

describe("embeddings", () => {
  it("is off unless asked, and says what is missing", () => {
    expect(embeddingsConfig({})).toEqual({ mode: "off" })
    expect(embeddingsFromEnv({})).toBeNull()
    expect(
      embeddingsConfig({
        KNOWLEDGE_EMBEDDINGS: "openai-compatible",
        KNOWLEDGE_EMBEDDINGS_URL: "https://example.com/v1",
      })
    ).toEqual({
      mode: "incomplete",
      missing: ["KNOWLEDGE_EMBEDDINGS_MODEL", "KNOWLEDGE_EMBEDDINGS_KEY"],
    })
    expect(embeddingsFromEnv({ KNOWLEDGE_EMBEDDINGS: "local" })?.model).toBe(
      "local-hashing-v1"
    )
  })

  it("the local embedder is deterministic, unit length, and closer for shared words", async () => {
    const local = localEmbeddings()
    const [a, b, c, again] = await local.embed([
      "refund within thirty days",
      "refunds are paid within thirty days",
      "the warehouse opens at nine",
      "refund within thirty days",
    ])
    expect(a).toHaveLength(1024)
    expect(a).toEqual(again)
    expect(cosine(a!, a!)).toBeCloseTo(1, 6)
    expect(cosine(a!, b!)).toBeGreaterThan(cosine(a!, c!))
  })

  it("speaks the OpenAI embeddings API with the dimensions asked, and checks them", async () => {
    const calls: {
      url: string
      body: { model: string; input: string[]; dimensions: number }
    }[] = []
    const provider = openAiCompatibleEmbeddings({
      url: "https://gateway.example.com/v1/",
      model: "example/embed-1",
      key: "test-key",
      dimensions: 3,
      fetch: (async (url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body))
        calls.push({ url, body })
        return new Response(
          JSON.stringify({
            data: body.input
              .map((_: string, index: number) => ({
                index,
                embedding: [index, 0, 1],
              }))
              .reverse(),
          })
        )
      }) as typeof fetch,
    })
    expect(await provider.embed(["a", "b"])).toEqual([
      [0, 0, 1],
      [1, 0, 1],
    ])
    expect(calls[0]).toEqual({
      url: "https://gateway.example.com/v1/embeddings",
      body: { model: "example/embed-1", input: ["a", "b"], dimensions: 3 },
    })
    const wrong = openAiCompatibleEmbeddings({
      url: "https://x.example.com/v1",
      model: "m",
      key: "k",
      dimensions: 4,
      fetch: (async () =>
        new Response(
          JSON.stringify({ data: [{ index: 0, embedding: [1] }] })
        )) as typeof fetch,
    })
    await expect(wrong.embed(["a"])).rejects.toThrow(/dimensions/)
  })
})
