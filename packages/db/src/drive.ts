import { randomUUID } from "node:crypto"

import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { user } from "./schema/auth.ts"
import {
  driveBlob,
  driveChange,
  driveFile,
  driveState,
} from "./schema/drive.ts"

// The workspace's drive (E3). Every function takes the tenant that route auth verified and narrows every query to it.
// People upload into the drive; Eve (a separate step) reads a copy and records its changes with `recordDriveChange`;
// anyone in the workspace saves them back with `saveDrive`, one save at a time: while one runs the drive is busy, and a
// save that started more than a minute ago and never finished no longer holds it.

export const DRIVE_MAX_BYTES = 4 * 1024 * 1024
export const DRIVE_NAME_MAX_LENGTH = 200
export const DRIVE_MAX_FILES = 500
const SAVE_HOLD_MS = 60_000

export type DriveFileKindId = "pdf" | "doc" | "sheet" | "image" | "text"

export class DriveInputError extends Error {
  readonly code: "file" | "name" | "size" | "limit"
  constructor(code: DriveInputError["code"]) {
    super(`Invalid drive file ${code}`)
    this.name = "DriveInputError"
    this.code = code
  }
}

export type DriveFileRecord = {
  id: string
  name: string
  kind: DriveFileKindId
  size: number
  /** Who saved it last: a person, Eve, or null when that account was deleted. */
  changedBy: { kind: "person"; name: string } | { kind: "agent" } | null
  changedAt: Date
  /** `saved`: as in the drive; `changed`: Eve changed it in its copy; `new`: only in Eve's copy. */
  state: "saved" | "changed" | "new"
}

export type DriveOverview = {
  files: DriveFileRecord[]
  snapshotAt: Date
  /** Bytes of the files as Eve's copy holds them. */
  bytes: number
  unsaved: number
}

/** The kind of a file, from its type and then its name. */
export function driveKindOf(name: string, mimeType: string): DriveFileKindId {
  const type = mimeType.toLowerCase()
  const ext = name.toLowerCase().split(".").pop() ?? ""
  if (type === "application/pdf" || ext === "pdf") return "pdf"
  if (type.startsWith("image/")) return "image"
  if (
    /spreadsheet|excel|csv/.test(type) ||
    ["csv", "xls", "xlsx", "ods", "numbers"].includes(ext)
  )
    return "sheet"
  if (
    /word|opendocument\.text|rtf/.test(type) ||
    ["doc", "docx", "odt", "rtf", "pages"].includes(ext)
  )
    return "doc"
  return "text"
}

function cleanName(name: string): string {
  const clean = String(name ?? "")
    .replace(/[\\/]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
  if (!clean || clean.length > DRIVE_NAME_MAX_LENGTH)
    throw new DriveInputError("name")
  return clean
}

function checkBytes(bytes: Uint8Array) {
  if (!(bytes instanceof Uint8Array)) throw new DriveInputError("file")
  if (bytes.byteLength > DRIVE_MAX_BYTES) throw new DriveInputError("size")
}

async function ensureState(db: Db, organizationId: string, now: Date) {
  await db
    .insert(driveState)
    .values({ organizationId, snapshotAt: now })
    .onConflictDoNothing()
}

/** The drive as the page shows it: every file with its state, and Eve's copy. */
export async function getDrive(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<DriveOverview> {
  await ensureState(db, organizationId, now)
  const [files, changes, [state]] = await Promise.all([
    db
      .select({
        id: driveFile.id,
        name: driveFile.name,
        mimeType: driveFile.mimeType,
        size: driveFile.size,
        changedAt: driveFile.changedAt,
        changedByAgent: driveFile.changedByAgent,
        changedBy: driveFile.changedBy,
        person: user.name,
      })
      .from(driveFile)
      .leftJoin(user, eq(user.id, driveFile.changedBy))
      .where(eq(driveFile.organizationId, organizationId))
      .orderBy(asc(driveFile.name)),
    db
      .select({
        name: driveChange.name,
        mimeType: driveChange.mimeType,
        size: driveChange.size,
        changedAt: driveChange.changedAt,
      })
      .from(driveChange)
      .where(eq(driveChange.organizationId, organizationId)),
    db
      .select({ snapshotAt: driveState.snapshotAt })
      .from(driveState)
      .where(eq(driveState.organizationId, organizationId)),
  ])
  const pending = new Map(changes.map((change) => [change.name, change]))
  const records: DriveFileRecord[] = files.map((file) => {
    const change = pending.get(file.name)
    pending.delete(file.name)
    return {
      id: file.id,
      name: file.name,
      kind: driveKindOf(file.name, change?.mimeType ?? file.mimeType),
      size: change?.size ?? file.size,
      changedBy: change
        ? { kind: "agent" }
        : file.changedByAgent
          ? { kind: "agent" }
          : file.changedBy
            ? { kind: "person", name: file.person ?? "" }
            : null,
      changedAt: change?.changedAt ?? file.changedAt,
      state: change ? "changed" : "saved",
    }
  })
  for (const change of pending.values())
    records.push({
      id: `new:${change.name}`,
      name: change.name,
      kind: driveKindOf(change.name, change.mimeType),
      size: change.size,
      changedBy: { kind: "agent" },
      changedAt: change.changedAt,
      state: "new",
    })
  records.sort(
    (a, b) =>
      Number(b.state !== "saved") - Number(a.state !== "saved") ||
      b.changedAt.getTime() - a.changedAt.getTime()
  )
  return {
    files: records,
    snapshotAt: state?.snapshotAt ?? now,
    bytes: records.reduce((sum, file) => sum + file.size, 0),
    unsaved: changes.length,
  }
}

/** A person's upload: into the drive at once, in place of a file of the same name. */
export async function uploadToDrive(
  db: Db,
  organizationId: string,
  userId: string,
  input: { name: string; mimeType: string; bytes: Uint8Array },
  now: Date = new Date()
): Promise<string> {
  const name = cleanName(input.name)
  checkBytes(input.bytes)
  const mimeType =
    String(input.mimeType ?? "").slice(0, 120) || "application/octet-stream"
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: driveFile.id })
      .from(driveFile)
      .where(
        and(
          eq(driveFile.organizationId, organizationId),
          eq(driveFile.name, name)
        )
      )
    if (!existing) {
      const [{ count }] = (await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(driveFile)
        .where(eq(driveFile.organizationId, organizationId))) as [
        { count: number },
      ]
      if (count >= DRIVE_MAX_FILES) throw new DriveInputError("limit")
    }
    const id = existing?.id ?? randomUUID()
    const values = {
      mimeType,
      size: input.bytes.byteLength,
      changedBy: userId,
      changedByAgent: false,
      changedAt: now,
    }
    if (existing)
      await tx.update(driveFile).set(values).where(eq(driveFile.id, id))
    else
      await tx.insert(driveFile).values({ id, organizationId, name, ...values })
    await tx
      .insert(driveBlob)
      .values({ fileId: id, bytes: input.bytes })
      .onConflictDoUpdate({
        target: driveBlob.fileId,
        set: { bytes: input.bytes },
      })
    return id
  })
}

/** A change Eve made in its copy: a new file, or new bytes for one of the drive's files. */
export async function recordDriveChange(
  db: Db,
  organizationId: string,
  input: { name: string; mimeType: string; bytes: Uint8Array },
  now: Date = new Date()
): Promise<void> {
  const name = cleanName(input.name)
  checkBytes(input.bytes)
  const mimeType =
    String(input.mimeType ?? "").slice(0, 120) || "application/octet-stream"
  await db
    .insert(driveChange)
    .values({
      organizationId,
      name,
      mimeType,
      size: input.bytes.byteLength,
      bytes: input.bytes,
      changedAt: now,
    })
    .onConflictDoUpdate({
      target: [driveChange.organizationId, driveChange.name],
      set: {
        mimeType,
        size: input.bytes.byteLength,
        bytes: input.bytes,
        changedAt: now,
      },
    })
}

/** Takes Eve's copy again: it reads the drive as it is now. Its unsaved changes stay. */
export async function refreshDriveCopy(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<void> {
  await ensureState(db, organizationId, now)
  await db
    .update(driveState)
    .set({ snapshotAt: now })
    .where(eq(driveState.organizationId, organizationId))
}

/**
 * Saves Eve's changes into the drive, all at once, as the person who saves (Eve stays the one who changed them). Busy
 * when another save holds the drive: nothing changes and the caller tries again. Saved: how many files it wrote.
 */
export async function saveDrive(
  db: Db,
  organizationId: string,
  now: Date = new Date()
): Promise<{ state: "busy" } | { state: "saved"; files: number }> {
  await ensureState(db, organizationId, now)
  const held = await db
    .update(driveState)
    .set({ savingSince: now })
    .where(
      and(
        eq(driveState.organizationId, organizationId),
        or(
          isNull(driveState.savingSince),
          lt(driveState.savingSince, new Date(now.getTime() - SAVE_HOLD_MS))
        )
      )
    )
    .returning({ organizationId: driveState.organizationId })
  if (!held.length) return { state: "busy" }
  try {
    return await db.transaction(async (tx) => {
      const changes = await tx
        .select()
        .from(driveChange)
        .where(eq(driveChange.organizationId, organizationId))
      if (!changes.length) return { state: "saved" as const, files: 0 }
      const existing = await tx
        .select({ id: driveFile.id, name: driveFile.name })
        .from(driveFile)
        .where(
          and(
            eq(driveFile.organizationId, organizationId),
            inArray(
              driveFile.name,
              changes.map((change) => change.name)
            )
          )
        )
      const ids = new Map(existing.map((file) => [file.name, file.id]))
      for (const change of changes) {
        const id = ids.get(change.name) ?? randomUUID()
        const values = {
          mimeType: change.mimeType,
          size: change.size,
          changedBy: null,
          changedByAgent: true,
          changedAt: change.changedAt,
        }
        if (ids.has(change.name))
          await tx.update(driveFile).set(values).where(eq(driveFile.id, id))
        else
          await tx
            .insert(driveFile)
            .values({ id, organizationId, name: change.name, ...values })
        await tx
          .insert(driveBlob)
          .values({ fileId: id, bytes: change.bytes })
          .onConflictDoUpdate({
            target: driveBlob.fileId,
            set: { bytes: change.bytes },
          })
      }
      await tx
        .delete(driveChange)
        .where(eq(driveChange.organizationId, organizationId))
      return { state: "saved" as const, files: changes.length }
    })
  } finally {
    await db
      .update(driveState)
      .set({ savingSince: null })
      .where(eq(driveState.organizationId, organizationId))
  }
}

/** Holds the drive as a save would, for the browser tests and the agent's long saves; null releases it. */
export async function holdDrive(
  db: Db,
  organizationId: string,
  since: Date | null
): Promise<void> {
  await ensureState(db, organizationId, since ?? new Date())
  await db
    .update(driveState)
    .set({ savingSince: since })
    .where(eq(driveState.organizationId, organizationId))
}

/**
 * A file as Eve's copy holds it, by name: Eve's own unsaved change when there is one, the drive's file otherwise. Null
 * when the workspace has no file of that name. For the agent's tools; the page never reads bytes this way.
 */
export async function readDriveCopy(
  db: Db,
  organizationId: string,
  name: string
): Promise<{ name: string; mimeType: string; bytes: Uint8Array } | null> {
  const wanted = String(name ?? "").trim()
  if (!wanted) return null
  const [change] = await db
    .select({ mimeType: driveChange.mimeType, bytes: driveChange.bytes })
    .from(driveChange)
    .where(
      and(
        eq(driveChange.organizationId, organizationId),
        eq(driveChange.name, wanted)
      )
    )
    .limit(1)
  if (change)
    return {
      name: wanted,
      mimeType: change.mimeType,
      bytes: new Uint8Array(change.bytes),
    }
  const [file] = await db
    .select({ mimeType: driveFile.mimeType, bytes: driveBlob.bytes })
    .from(driveFile)
    .innerJoin(driveBlob, eq(driveBlob.fileId, driveFile.id))
    .where(
      and(
        eq(driveFile.organizationId, organizationId),
        eq(driveFile.name, wanted)
      )
    )
    .limit(1)
  return file
    ? {
        name: wanted,
        mimeType: file.mimeType,
        bytes: new Uint8Array(file.bytes),
      }
    : null
}
