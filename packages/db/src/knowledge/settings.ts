import { eq } from "drizzle-orm"

import type { Db } from "../client.ts"
import { knowledgeSettings } from "../schema/knowledge.ts"
import {
  KnowledgeInputError,
  type KnowledgeReader,
  requireManager,
} from "./access.ts"

// How a workspace cuts and keeps its documents (N9). Read by indexing for the workspace being indexed; changed only by
// its owners and admins.

/** The sources a workspace can read from besides uploads. Connecting them is a later step (the agent's connections). */
export const KNOWLEDGE_SOURCES = ["drive", "contentful", "sanity"] as const
export type KnowledgeSource = (typeof KNOWLEDGE_SOURCES)[number]

export type KnowledgeSettings = {
  chunkSize: number
  chunkOverlap: number
  keepVersions: number
  sources: KnowledgeSource[]
}

export const KNOWLEDGE_DEFAULTS: KnowledgeSettings = {
  chunkSize: 1200,
  chunkOverlap: 150,
  keepVersions: 20,
  sources: [],
}

export const CHUNK_SIZE_RANGE = [300, 4000] as const
export const KEEP_VERSIONS_RANGE = [1, 100] as const

export async function getKnowledgeSettings(
  db: Db,
  organizationId: string
): Promise<KnowledgeSettings> {
  const [row] = await db
    .select()
    .from(knowledgeSettings)
    .where(eq(knowledgeSettings.organizationId, organizationId))
    .limit(1)
  if (!row) return { ...KNOWLEDGE_DEFAULTS }
  return {
    chunkSize: row.chunkSize,
    chunkOverlap: row.chunkOverlap,
    keepVersions: row.keepVersions,
    sources: row.sources.filter((s): s is KnowledgeSource =>
      (KNOWLEDGE_SOURCES as readonly string[]).includes(s)
    ),
  }
}

export async function updateKnowledgeSettings(
  db: Db,
  reader: KnowledgeReader,
  input: KnowledgeSettings
): Promise<KnowledgeSettings> {
  requireManager(reader)
  const whole = (n: number) => Number.isInteger(n)
  if (
    !whole(input.chunkSize) ||
    input.chunkSize < CHUNK_SIZE_RANGE[0] ||
    input.chunkSize > CHUNK_SIZE_RANGE[1]
  )
    throw new KnowledgeInputError("chunkSize")
  if (
    !whole(input.chunkOverlap) ||
    input.chunkOverlap < 0 ||
    input.chunkOverlap > Math.floor(input.chunkSize / 2)
  )
    throw new KnowledgeInputError("chunkOverlap")
  if (
    !whole(input.keepVersions) ||
    input.keepVersions < KEEP_VERSIONS_RANGE[0] ||
    input.keepVersions > KEEP_VERSIONS_RANGE[1]
  )
    throw new KnowledgeInputError("keepVersions")
  const sources = [...new Set(input.sources)].filter((s) =>
    (KNOWLEDGE_SOURCES as readonly string[]).includes(s)
  )
  const values = {
    chunkSize: input.chunkSize,
    chunkOverlap: input.chunkOverlap,
    keepVersions: input.keepVersions,
    sources,
    updatedBy: reader.userId,
  }
  await db
    .insert(knowledgeSettings)
    .values({ organizationId: reader.organizationId, ...values })
    .onConflictDoUpdate({
      target: knowledgeSettings.organizationId,
      set: values,
    })
  return getKnowledgeSettings(db, reader.organizationId)
}
