import { and, desc, eq, isNotNull, max } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { brandVersion } from "./schema/brand.ts"

// Brand context (F8), for its page and, later, the agent that reads it before writing and proposes changes. Every
// function takes the tenant that route auth verified. Versions are never rewritten: an edit or a restore adds one,
// the latest published is current, and the agent's change waits as the one proposal until a person decides.

/** The sections of the document, in the order it reads; their titles are the page's words. */
export const BRAND_SECTIONS = ["voice", "words", "audience", "visual"] as const
export const BRAND_BODY_MAX_LENGTH = 2000
export const BRAND_NOTE_MAX_LENGTH = 200

export type BrandSectionId = (typeof BRAND_SECTIONS)[number]
export type BrandSections = { id: BrandSectionId; body: string }[]

export type BrandAuthor =
  | { kind: "person"; id: string; name: string }
  | { kind: "agent"; approvedBy: string | null }
  | null

export type BrandVersionRecord = {
  version: number
  note: string
  restoredFrom: number | null
  author: BrandAuthor
  createdAt: Date
}

export type BrandRecord = {
  version: number
  sections: BrandSections
  author: BrandAuthor
  updatedAt: Date
  /** Published versions, newest first. */
  versions: BrandVersionRecord[]
  proposal: {
    id: string
    reason: string
    sections: BrandSections
    createdAt: Date
  } | null
}

/** A write the brand context refuses, named so the caller can say why in its own words. */
export class BrandInputError extends Error {
  readonly code: "empty" | "body" | "note" | "reason" | "version"
  constructor(code: BrandInputError["code"]) {
    super(`Invalid brand context ${code}`)
    this.name = "BrandInputError"
    this.code = code
  }
}

/** The sections in their order, trimmed, the empty ones left out; at least one must say something. */
function cleanSections(
  sections: readonly { id: string; body: string }[]
): BrandSections {
  const kept: BrandSections = []
  for (const id of BRAND_SECTIONS) {
    const body = sections.find((section) => section.id === id)?.body.trim()
    if (!body) continue
    if (body.length > BRAND_BODY_MAX_LENGTH) throw new BrandInputError("body")
    kept.push({ id, body })
  }
  if (kept.length === 0) throw new BrandInputError("empty")
  return kept
}

function cleanText(
  text: string | undefined,
  limit: number,
  code: "note" | "reason"
) {
  const value = (text ?? "").trim()
  if (value.length > limit) throw new BrandInputError(code)
  return value
}

async function assertMember(db: Db, organizationId: string, userId: string) {
  const [row] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  if (!row) throw new Error("Not a member of this workspace")
}

/** The workspace's brand context with its history and the proposal waiting; null before anyone wrote it. */
export async function getBrand(
  db: Db,
  organizationId: string
): Promise<BrandRecord | null> {
  const approver = alias(user, "approver")
  const rows = await db
    .select({
      id: brandVersion.id,
      version: brandVersion.version,
      sections: brandVersion.sections,
      note: brandVersion.note,
      state: brandVersion.state,
      reason: brandVersion.reason,
      restoredFrom: brandVersion.restoredFrom,
      byAgent: brandVersion.byAgent,
      authorId: brandVersion.authorId,
      authorName: user.name,
      approvedBy: approver.name,
      createdAt: brandVersion.createdAt,
    })
    .from(brandVersion)
    .leftJoin(user, eq(user.id, brandVersion.authorId))
    .leftJoin(approver, eq(approver.id, brandVersion.approvedById))
    .where(eq(brandVersion.organizationId, organizationId))
    .orderBy(desc(brandVersion.createdAt))
  const author = (row: (typeof rows)[number]): BrandAuthor =>
    row.byAgent
      ? { kind: "agent", approvedBy: row.approvedBy }
      : row.authorId && row.authorName
        ? { kind: "person", id: row.authorId, name: row.authorName }
        : null
  const published = rows
    .filter((row) => row.state === "published" && row.version !== null)
    .sort((a, b) => b.version! - a.version!)
  const current = published[0]
  if (!current) return null
  const proposed = rows.find((row) => row.state === "proposed")
  return {
    version: current.version!,
    sections: current.sections as BrandSections,
    author: author(current),
    updatedAt: new Date(current.createdAt),
    versions: published.map((row) => ({
      version: row.version!,
      note: row.note,
      restoredFrom: row.restoredFrom,
      author: author(row),
      createdAt: new Date(row.createdAt),
    })),
    proposal: proposed
      ? {
          id: proposed.id,
          reason: proposed.reason ?? "",
          sections: proposed.sections as BrandSections,
          createdAt: new Date(proposed.createdAt),
        }
      : null,
  }
}

async function nextVersion(tx: Db, organizationId: string) {
  const [top] = await tx
    .select({ last: max(brandVersion.version) })
    .from(brandVersion)
    .where(
      and(
        eq(brandVersion.organizationId, organizationId),
        isNotNull(brandVersion.version)
      )
    )
  return (top?.last ?? 0) + 1
}

/** A person's edit: a new published version, current at once. */
export async function saveBrand(
  db: Db,
  organizationId: string,
  userId: string,
  input: { sections: readonly { id: string; body: string }[]; note?: string }
): Promise<number> {
  await assertMember(db, organizationId, userId)
  const sections = cleanSections(input.sections)
  const note = cleanText(input.note, BRAND_NOTE_MAX_LENGTH, "note")
  return db.transaction(async (tx) => {
    const version = await nextVersion(tx as unknown as Db, organizationId)
    await tx.insert(brandVersion).values({
      id: crypto.randomUUID(),
      organizationId,
      version,
      sections,
      note,
      state: "published",
      authorId: userId,
    })
    return version
  })
}

/** Brings an earlier version back as a new one; the versions in between stay. */
export async function restoreBrand(
  db: Db,
  organizationId: string,
  userId: string,
  version: number
): Promise<number> {
  await assertMember(db, organizationId, userId)
  const [earlier] = await db
    .select({ sections: brandVersion.sections })
    .from(brandVersion)
    .where(
      and(
        eq(brandVersion.organizationId, organizationId),
        eq(brandVersion.version, version),
        eq(brandVersion.state, "published")
      )
    )
    .limit(1)
  if (!earlier) throw new BrandInputError("version")
  return db.transaction(async (tx) => {
    const next = await nextVersion(tx as unknown as Db, organizationId)
    await tx.insert(brandVersion).values({
      id: crypto.randomUUID(),
      organizationId,
      version: next,
      sections: earlier.sections,
      note: "",
      restoredFrom: version,
      state: "published",
      authorId: userId,
    })
    return next
  })
}

/** The agent's change: it waits as the one proposal, a newer one replacing the last. */
export async function proposeBrand(
  db: Db,
  organizationId: string,
  input: {
    sections: readonly { id: string; body: string }[]
    reason: string
    note: string
  }
): Promise<string> {
  const sections = cleanSections(input.sections)
  const reason = cleanText(input.reason, BRAND_BODY_MAX_LENGTH, "reason")
  if (!reason) throw new BrandInputError("reason")
  const note = cleanText(input.note, BRAND_NOTE_MAX_LENGTH, "note")
  const id = crypto.randomUUID()
  await db.transaction(async (tx) => {
    await tx
      .update(brandVersion)
      .set({ state: "declined" })
      .where(
        and(
          eq(brandVersion.organizationId, organizationId),
          eq(brandVersion.state, "proposed")
        )
      )
    await tx.insert(brandVersion).values({
      id,
      organizationId,
      version: null,
      sections,
      note,
      reason,
      state: "proposed",
      byAgent: true,
    })
  })
  return id
}

/**
 * An owner's or admin's decision on the agent's proposal: approved, it becomes the next version; declined, it is kept
 * out of the history. False when the workspace has no such proposal waiting.
 */
export async function reviewBrandProposal(
  db: Db,
  organizationId: string,
  userId: string,
  id: string,
  decision: "approve" | "decline"
): Promise<boolean> {
  await assertMember(db, organizationId, userId)
  return db.transaction(async (tx) => {
    const [waiting] = await tx
      .select({ id: brandVersion.id })
      .from(brandVersion)
      .where(
        and(
          eq(brandVersion.organizationId, organizationId),
          eq(brandVersion.id, id),
          eq(brandVersion.state, "proposed")
        )
      )
      .for("update")
    if (!waiting) return false
    if (decision === "decline") {
      await tx
        .update(brandVersion)
        .set({ state: "declined" })
        .where(eq(brandVersion.id, id))
      return true
    }
    const version = await nextVersion(tx as unknown as Db, organizationId)
    await tx
      .update(brandVersion)
      .set({
        state: "published",
        version,
        approvedById: userId,
        createdAt: new Date(),
      })
      .where(eq(brandVersion.id, id))
    return true
  })
}
