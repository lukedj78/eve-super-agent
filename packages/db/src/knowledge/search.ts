import { sql } from "drizzle-orm"

import type { Db } from "../client.ts"
import {
  knowledgeChunk,
  knowledgeDocument,
  knowledgeFolder,
} from "../schema/knowledge.ts"
import { documentReadable, type KnowledgeReader } from "./access.ts"
import type { EmbeddingProvider } from "./embeddings.ts"

// Retrieval (N6, and the one tool every channel will use): hybrid search over the passages of the documents the reader
// may open. Two rankings, keyword (Postgres full text) and meaning (pgvector cosine distance, when embeddings are
// configured), merged by reciprocal rank fusion. Both rankings filter by workspace and by reader inside the query, before
// the limit: a passage the reader may not open never reaches the ranking, so it can neither show nor push out another.
// Every passage carries its document and the version it was cut from. Nothing found is an empty list: the caller says
// "I don't know", never guesses.

export type Passage = {
  chunkId: string
  documentId: string
  documentTitle: string
  folder: string | null
  /** The version of the document the passage was cut from. */
  version: number
  content: string
  /** Fused score; higher is better. Comparable within one search only. */
  score: number
  /** Which rankings found it. */
  matchedBy: ("keyword" | "meaning")[]
}

export type SearchOptions = {
  /** Passages to return. */
  limit?: number
  /** How far each ranking looks before fusion. */
  depth?: number
  /**
   * The weakest cosine similarity a passage found by meaning alone may have. Below it, the passage is noise: a question
   * about something the documents do not hold still has a nearest passage.
   */
  minSimilarity?: number
  /** Only the documents filed in this folder (the customer chat's help articles, C-14). */
  folderId?: string
}

const RRF_K = 60

/** A search box's words as a full-text query: each word must appear (simple dictionary, no stemming, any language). */
function keywordQuery(question: string) {
  const terms = question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return [...new Set(terms)].filter((t) => t.length > 1).slice(0, 24)
}

type Ranked = {
  chunkId: string
  documentId: string
  documentTitle: string
  folder: string | null
  version: number
  content: string
}

export async function searchKnowledge(
  db: Db,
  reader: KnowledgeReader,
  question: string,
  embeddings: EmbeddingProvider | null,
  options: SearchOptions = {}
): Promise<Passage[]> {
  const limit = options.limit ?? 6
  const depth = options.depth ?? 30
  const minSimilarity = options.minSimilarity ?? 0.25
  const text = question.trim()
  if (!text) return []

  const select = sql`select c.id as "chunkId", c.document_id as "documentId", ${knowledgeDocument.title} as "documentTitle",
      (select f.name from ${knowledgeFolder} f where f.id = ${knowledgeDocument.folderId}) as folder,
      c.version, c.content`
  const from = sql`from ${knowledgeChunk} c join ${knowledgeDocument} on ${knowledgeDocument.id} = c.document_id
      where c.organization_id = ${reader.organizationId}
        and ${knowledgeDocument.organizationId} = ${reader.organizationId}
        and c.version = ${knowledgeDocument.currentVersion}
        and ${knowledgeDocument.status} = 'ready'
        and ${documentReadable(reader)}
        ${options.folderId ? sql`and ${knowledgeDocument.folderId} = ${options.folderId}` : sql``}`

  const rankings: { name: "keyword" | "meaning"; rows: Ranked[] }[] = []

  // Keyword: OR of the words, ranked by cover density, so a passage with more of them ranks first.
  const terms = keywordQuery(text)
  if (terms.length) {
    const tsquery = terms.join(" | ")
    const result = await db.execute(
      sql`${select} ${from} and c.search @@ to_tsquery('simple', ${tsquery})
          order by ts_rank_cd(c.search, to_tsquery('simple', ${tsquery})) desc, c.id
          limit ${depth}`
    )
    rankings.push({ name: "keyword", rows: result.rows as Ranked[] })
  }

  // Meaning: nearest passages by cosine distance, kept only above the similarity floor.
  if (embeddings) {
    const [vector] = await embeddings.embed([text])
    if (vector) {
      const literal = `[${vector.join(",")}]`
      const result = await db.execute(
        sql`select * from (${select}, 1 - (c.embedding <=> ${literal}::vector) as similarity
            ${from} and c.embedding is not null and c.embedding_model = ${embeddings.model}
            order by c.embedding <=> ${literal}::vector, c.id
            limit ${depth}) nearest where similarity >= ${minSimilarity}`
      )
      rankings.push({ name: "meaning", rows: result.rows as Ranked[] })
    }
  }

  const fused = new Map<string, Passage>()
  for (const { name, rows } of rankings)
    rows.forEach((row, rank) => {
      const found = fused.get(row.chunkId)
      const score = 1 / (RRF_K + rank + 1)
      if (found) {
        found.score += score
        found.matchedBy.push(name)
      } else
        fused.set(row.chunkId, {
          chunkId: row.chunkId,
          documentId: row.documentId,
          documentTitle: row.documentTitle,
          folder: row.folder,
          version: Number(row.version),
          content: row.content,
          score,
          matchedBy: [name],
        })
    })
  return [...fused.values()]
    .sort((a, b) => b.score - a.score || a.chunkId.localeCompare(b.chunkId))
    .slice(0, limit)
}
