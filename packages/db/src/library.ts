import { and, desc, eq, or } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { libraryAsset, libraryBlob } from "./schema/library.ts"

// Library (F7), for its page and, later, the agent that saves what it makes. Every function takes the tenant that
// route auth verified and the person: a workspace file is seen by everyone in its workspace, a personal one only by
// its person. The bytes are kept in Postgres, capped, so no storage service is needed; another store can take their
// place behind these functions.

export const LIBRARY_MAX_BYTES = 4 * 1024 * 1024
export const LIBRARY_NAME_MAX_LENGTH = 200

export type LibraryKind = "image" | "document" | "data" | "video"
export type LibraryScope = "personal" | "workspace"

/** The formats the library keeps, and the kind each is filed under. */
export const LIBRARY_TYPES: Record<string, LibraryKind> = {
  "image/png": "image",
  "image/jpeg": "image",
  "image/gif": "image",
  "image/webp": "image",
  "image/svg+xml": "image",
  "application/pdf": "document",
  "text/plain": "document",
  "text/markdown": "document",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "document",
  "text/csv": "data",
  "application/json": "data",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "data",
  "video/mp4": "video",
  "video/webm": "video",
}

export type LibraryAssetRecord = {
  id: string
  name: string
  kind: LibraryKind
  mimeType: string
  size: number
  scope: LibraryScope
  author:
    { kind: "agent" } | { kind: "person"; id: string; name: string } | null
  chat: { id: string; title: string } | null
  createdAt: Date
  /** The person may delete it: theirs, or a workspace file and they own or run the workspace. */
  canDelete: boolean
}

/** A file the library refuses, named so the caller can say why in its own words. */
export class LibraryInputError extends Error {
  readonly code: "name" | "type" | "size" | "empty"
  constructor(code: LibraryInputError["code"]) {
    super(`Invalid library file ${code}`)
    this.name = "LibraryInputError"
    this.code = code
  }
}

const visible = (organizationId: string, userId: string) =>
  and(
    eq(libraryAsset.organizationId, organizationId),
    or(eq(libraryAsset.scope, "workspace"), eq(libraryAsset.ownerId, userId))
  )

async function roleIn(db: Db, organizationId: string, userId: string) {
  const [row] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId))
    )
    .limit(1)
  return row?.role ?? null
}

/** What the person sees in the workspace's library, newest first. */
export async function listLibrary(
  db: Db,
  organizationId: string,
  userId: string
): Promise<LibraryAssetRecord[]> {
  const role = await roleIn(db, organizationId, userId)
  if (!role) return []
  const runs = role === "owner" || role === "admin"
  const rows = await db
    .select({
      id: libraryAsset.id,
      name: libraryAsset.name,
      kind: libraryAsset.kind,
      mimeType: libraryAsset.mimeType,
      size: libraryAsset.size,
      scope: libraryAsset.scope,
      ownerId: libraryAsset.ownerId,
      ownerName: user.name,
      byAgent: libraryAsset.byAgent,
      chatId: libraryAsset.chatId,
      chatTitle: libraryAsset.chatTitle,
      createdAt: libraryAsset.createdAt,
    })
    .from(libraryAsset)
    .leftJoin(user, eq(user.id, libraryAsset.ownerId))
    .where(visible(organizationId, userId))
    .orderBy(desc(libraryAsset.createdAt), desc(libraryAsset.id))
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    mimeType: row.mimeType,
    size: row.size,
    scope: row.scope,
    author: row.byAgent
      ? { kind: "agent" }
      : row.ownerId && row.ownerName
        ? { kind: "person", id: row.ownerId, name: row.ownerName }
        : null,
    chat:
      row.chatId && row.chatTitle
        ? { id: row.chatId, title: row.chatTitle }
        : null,
    createdAt: new Date(row.createdAt),
    canDelete: row.ownerId === userId || (runs && row.scope === "workspace"),
  }))
}

/**
 * Keeps a file: one a person uploads, or one Eve made for them (`byAgent`, with the chat it came from). Refused when
 * it is empty, too large, of a format the library does not keep, or the person is not in the workspace.
 */
export async function addToLibrary(
  db: Db,
  organizationId: string,
  userId: string,
  input: {
    name: string
    mimeType: string
    bytes: Uint8Array
    scope: LibraryScope
    byAgent?: boolean
    chat?: { id: string; title: string } | null
  }
): Promise<string> {
  if (!(await roleIn(db, organizationId, userId)))
    throw new Error("Not a member of this workspace")
  const name = input.name.trim()
  if (!name || name.length > LIBRARY_NAME_MAX_LENGTH)
    throw new LibraryInputError("name")
  const kind = LIBRARY_TYPES[input.mimeType]
  if (!kind) throw new LibraryInputError("type")
  if (input.bytes.byteLength === 0) throw new LibraryInputError("empty")
  if (input.bytes.byteLength > LIBRARY_MAX_BYTES)
    throw new LibraryInputError("size")
  const id = crypto.randomUUID()
  await db.transaction(async (tx) => {
    await tx.insert(libraryAsset).values({
      id,
      organizationId,
      ownerId: userId,
      scope: input.scope === "personal" ? "personal" : "workspace",
      name,
      kind,
      mimeType: input.mimeType,
      size: input.bytes.byteLength,
      byAgent: input.byAgent ?? false,
      chatId: input.chat?.id ?? null,
      chatTitle: input.chat?.title ?? null,
    })
    await tx
      .insert(libraryBlob)
      .values({ assetId: id, organizationId, bytes: input.bytes })
  })
  return id
}

/** A file's bytes for download, when the person can see it; null otherwise. */
export async function readLibraryFile(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<{ name: string; mimeType: string; bytes: Uint8Array } | null> {
  if (!(await roleIn(db, organizationId, userId))) return null
  const [row] = await db
    .select({
      name: libraryAsset.name,
      mimeType: libraryAsset.mimeType,
      bytes: libraryBlob.bytes,
    })
    .from(libraryAsset)
    .innerJoin(
      libraryBlob,
      and(
        eq(libraryBlob.assetId, libraryAsset.id),
        eq(libraryBlob.organizationId, organizationId)
      )
    )
    .where(and(visible(organizationId, userId), eq(libraryAsset.id, id)))
    .limit(1)
  return row ? { ...row, bytes: new Uint8Array(row.bytes) } : null
}

/** Deletes a file the person may delete; false otherwise. */
export async function deleteFromLibrary(
  db: Db,
  organizationId: string,
  userId: string,
  id: string
): Promise<boolean> {
  const role = await roleIn(db, organizationId, userId)
  if (!role) return false
  const runs = role === "owner" || role === "admin"
  const rows = await db
    .delete(libraryAsset)
    .where(
      and(
        eq(libraryAsset.organizationId, organizationId),
        eq(libraryAsset.id, id),
        runs
          ? or(
              eq(libraryAsset.ownerId, userId),
              eq(libraryAsset.scope, "workspace")
            )
          : eq(libraryAsset.ownerId, userId)
      )
    )
    .returning({ id: libraryAsset.id })
  return rows.length > 0
}
