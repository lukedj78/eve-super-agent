import { randomUUID } from "node:crypto"

import { and, asc, desc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import { repoNote, repository } from "./schema/repo-memory.ts"

// Repository memory (F9). A workspace lists the repositories it keeps notes on, by GitHub name, and each note says
// what kind of thing it is (build and test, style, release, watch out), what was learned, and where (a pull request,
// a run). People write notes; Eve adds its own as it works on a repository (a separate step). Every read and write is
// for one workspace.

export const REPO_NOTE_KINDS = ["build", "style", "release", "gotcha"] as const
export type RepoNoteKindId = (typeof REPO_NOTE_KINDS)[number]
export const isRepoNoteKind = (value: unknown): value is RepoNoteKindId =>
  typeof value === "string" &&
  (REPO_NOTE_KINDS as readonly string[]).includes(value)

export class RepoInputError extends Error {
  readonly field: "name" | "duplicate" | "text" | "source" | "kind"
  constructor(field: "name" | "duplicate" | "text" | "source" | "kind") {
    super(`Repository memory: invalid ${field}`)
    this.field = field
  }
}

/** `owner/name` as GitHub allows it, from a name or a GitHub address; null when it is neither. */
export function repositoryName(raw: string): string | null {
  const name = String(raw ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "")
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/.test(
    name
  ) && !/\/\.{1,2}$/.test(name)
    ? name
    : null
}

export type RepositoryRecord = { id: string; name: string }

export async function listRepositories(
  db: Db,
  organizationId: string
): Promise<RepositoryRecord[]> {
  return db
    .select({ id: repository.id, name: repository.name })
    .from(repository)
    .where(eq(repository.organizationId, organizationId))
    .orderBy(asc(repository.key))
}

export async function addRepository(
  db: Db,
  organizationId: string,
  by: string,
  raw: string
): Promise<RepositoryRecord> {
  const name = repositoryName(raw)
  if (!name) throw new RepoInputError("name")
  const id = randomUUID()
  const [row] = await db
    .insert(repository)
    .values({ id, organizationId, name, key: name.toLowerCase(), addedBy: by })
    .onConflictDoNothing()
    .returning({ id: repository.id })
  if (!row) throw new RepoInputError("duplicate")
  return { id, name }
}

export type RepoNoteRecord = {
  id: string
  kind: RepoNoteKindId
  text: string
  source: string
  author: { kind: "person" | "agent"; name: string | null }
  createdAt: Date
}

/** A repository's notes, newest first; null when the workspace has no such repository. */
export async function listRepoNotes(
  db: Db,
  organizationId: string,
  repositoryId: string
): Promise<RepoNoteRecord[] | null> {
  const [repo] = await db
    .select({ id: repository.id })
    .from(repository)
    .where(
      and(
        eq(repository.organizationId, organizationId),
        eq(repository.id, repositoryId)
      )
    )
    .limit(1)
  if (!repo) return null
  const rows = await db
    .select({
      id: repoNote.id,
      kind: repoNote.kind,
      text: repoNote.text,
      source: repoNote.source,
      authorKind: repoNote.authorKind,
      authorName: user.name,
      createdAt: repoNote.createdAt,
    })
    .from(repoNote)
    .leftJoin(user, eq(user.id, repoNote.authorId))
    .where(
      and(
        eq(repoNote.organizationId, organizationId),
        eq(repoNote.repositoryId, repositoryId)
      )
    )
    .orderBy(desc(repoNote.createdAt))
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    text: row.text,
    source: row.source,
    author: { kind: row.authorKind, name: row.authorName },
    createdAt: row.createdAt,
  }))
}

export type RepoNoteInput = { kind: string; text: string; source?: string }

function cleanNote(input: RepoNoteInput) {
  if (!isRepoNoteKind(input.kind)) throw new RepoInputError("kind")
  const text = String(input.text ?? "")
    .trim()
    .replace(/\s+/g, " ")
  if (!text || text.length > 280) throw new RepoInputError("text")
  const source = String(input.source ?? "")
    .trim()
    .replace(/\s+/g, " ")
  if (source.length > 80) throw new RepoInputError("source")
  return { kind: input.kind, text, source }
}

/** A note written by a person (`by`) or, with `agent`, by Eve on their behalf. Null when there is no such repository. */
export async function addRepoNote(
  db: Db,
  organizationId: string,
  repositoryId: string,
  author: { userId: string | null; agent?: boolean },
  input: RepoNoteInput
): Promise<string | null> {
  const note = cleanNote(input)
  const [repo] = await db
    .select({ id: repository.id })
    .from(repository)
    .where(
      and(
        eq(repository.organizationId, organizationId),
        eq(repository.id, repositoryId)
      )
    )
    .limit(1)
  if (!repo) return null
  const id = randomUUID()
  await db.insert(repoNote).values({
    id,
    organizationId,
    repositoryId,
    ...note,
    authorKind: author.agent ? "agent" : "person",
    authorId: author.userId,
  })
  return id
}

export async function updateRepoNote(
  db: Db,
  organizationId: string,
  id: string,
  input: RepoNoteInput
): Promise<boolean> {
  const note = cleanNote(input)
  const rows = await db
    .update(repoNote)
    .set(note)
    .where(
      and(eq(repoNote.organizationId, organizationId), eq(repoNote.id, id))
    )
    .returning({ id: repoNote.id })
  return rows.length > 0
}

export async function deleteRepoNote(
  db: Db,
  organizationId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(repoNote)
    .where(
      and(eq(repoNote.organizationId, organizationId), eq(repoNote.id, id))
    )
    .returning({ id: repoNote.id })
  return rows.length > 0
}
