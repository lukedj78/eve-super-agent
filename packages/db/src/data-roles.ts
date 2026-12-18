import { randomUUID } from "node:crypto"

import { and, asc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { dataRole } from "./schema/data-roles.ts"
import { channelName } from "./watch.ts"

// Data roles (H12). For a person or a Slack channel, which of the workspace's data Eve may read when it answers them:
// documents, wiki, library, tasks and team memory, each read in full, only the records that are theirs, or not at all.
// Someone with no role gets the careful default: only their own records. A channel with no role gets nothing, since
// everyone in it sees the answer. A person must be a member of the workspace; one who leaves drops off the list.

export const DATA_SOURCES = [
  "documents",
  "wiki",
  "library",
  "tasks",
  "team-memory",
] as const
export type DataSourceId = (typeof DATA_SOURCES)[number]
export const DATA_ACCESS = ["read", "own", "none"] as const
export type DataAccessLevel = (typeof DATA_ACCESS)[number]
export const DATA_ROLE_KINDS = ["person", "channel"] as const
export type DataRoleKind = (typeof DATA_ROLE_KINDS)[number]

const isIn =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (list as readonly string[]).includes(value)
export const isDataSource = isIn(DATA_SOURCES)
export const isDataAccess = isIn(DATA_ACCESS)
export const isDataRoleKind = isIn(DATA_ROLE_KINDS)

/** What Eve reads for someone without a role (their own records) and in a channel without one (nothing). */
export const defaultDataAccess = (
  kind: DataRoleKind
): Record<DataSourceId, DataAccessLevel> =>
  Object.fromEntries(
    DATA_SOURCES.map((source) => [source, kind === "person" ? "own" : "none"])
  ) as Record<DataSourceId, DataAccessLevel>

export class DataRoleInputError extends Error {
  readonly field: "subject" | "role" | "duplicate"
  constructor(field: "subject" | "role" | "duplicate") {
    super(`Data role: invalid ${field}`)
    this.field = field
  }
}

export type DataRoleRecord = {
  id: string
  kind: DataRoleKind
  subject: string
  /** The person's name, or the channel's name with its #. */
  name: string
  role: string
  access: Record<DataSourceId, DataAccessLevel>
}

const accessOf = (raw: Record<string, string>) =>
  Object.fromEntries(
    DATA_SOURCES.map((source) => [
      source,
      isDataAccess(raw[source]) ? raw[source] : "none",
    ])
  ) as Record<DataSourceId, DataAccessLevel>

/** The workspace's data roles, people first, each by name; people who left the workspace are not listed. */
export async function listDataRoles(
  db: Db,
  organizationId: string
): Promise<DataRoleRecord[]> {
  const [rows, people] = await Promise.all([
    db
      .select()
      .from(dataRole)
      .where(eq(dataRole.organizationId, organizationId))
      .orderBy(asc(dataRole.subject)),
    db
      .select({ id: user.id, name: user.name })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, organizationId)),
  ])
  const names = new Map(people.map((person) => [person.id, person.name]))
  return rows
    .flatMap((row) => {
      const name = row.kind === "person" ? names.get(row.subject) : row.subject
      if (!name) return []
      return [
        {
          id: row.id,
          kind: row.kind,
          subject: row.subject,
          name,
          role: row.role,
          access: accessOf(row.access),
        },
      ]
    })
    .sort(
      (a, b) =>
        a.kind.localeCompare(b.kind) * -1 || a.name.localeCompare(b.name)
    )
}

/** Members of the workspace who have no data role yet, by name: the people the add dialog offers. */
export async function dataRoleCandidates(
  db: Db,
  organizationId: string
): Promise<{ id: string; name: string }[]> {
  const [people, listed] = await Promise.all([
    db
      .select({ id: user.id, name: user.name })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, organizationId))
      .orderBy(asc(user.name)),
    db
      .select({ subject: dataRole.subject })
      .from(dataRole)
      .where(
        and(
          eq(dataRole.organizationId, organizationId),
          eq(dataRole.kind, "person")
        )
      ),
  ])
  const taken = new Set(listed.map((row) => row.subject))
  return people.filter((person) => !taken.has(person.id))
}

export type DataRoleInput = {
  role: string
  access: Partial<Record<string, string>>
}

function cleanRole(input: DataRoleInput) {
  const role = String(input.role ?? "")
    .trim()
    .replace(/\s+/g, " ")
  if (!role || role.length > 40) throw new DataRoleInputError("role")
  const access = Object.fromEntries(
    DATA_SOURCES.map((source) => [
      source,
      isDataAccess(input.access?.[source]) ? input.access[source] : "none",
    ])
  ) as Record<DataSourceId, DataAccessLevel>
  return { role, access }
}

/**
 * Gives a person (a member of the workspace, by user id) or a Slack channel (by name) a data role. Throws
 * DataRoleInputError when the subject is not one of theirs, the role's name is empty or too long, or the subject
 * already has one.
 */
export async function addDataRole(
  db: Db,
  organizationId: string,
  by: string,
  input: DataRoleInput & { kind: DataRoleKind; subject: string }
): Promise<DataRoleRecord> {
  if (!isDataRoleKind(input.kind)) throw new DataRoleInputError("subject")
  const { role, access } = cleanRole(input)
  let subject: string
  let name: string
  if (input.kind === "channel") {
    const channel = channelName(input.subject)
    if (!channel) throw new DataRoleInputError("subject")
    subject = name = channel
  } else {
    const [person] = await db
      .select({ id: user.id, name: user.name })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(
        and(
          eq(member.organizationId, organizationId),
          eq(member.userId, String(input.subject ?? ""))
        )
      )
      .limit(1)
    if (!person) throw new DataRoleInputError("subject")
    subject = person.id
    name = person.name
  }
  const id = randomUUID()
  const [row] = await db
    .insert(dataRole)
    .values({
      id,
      organizationId,
      kind: input.kind,
      subject,
      role,
      access,
      updatedBy: by,
    })
    .onConflictDoNothing()
    .returning({ id: dataRole.id })
  if (!row) throw new DataRoleInputError("duplicate")
  return { id, kind: input.kind, subject, name, role, access }
}

/** Changes a data role's name and what it reads; null when the workspace has no such role. */
export async function updateDataRole(
  db: Db,
  organizationId: string,
  by: string,
  id: string,
  input: DataRoleInput
): Promise<{ kind: DataRoleKind; name: string } | null> {
  const { role, access } = cleanRole(input)
  const [row] = await db
    .update(dataRole)
    .set({ role, access, updatedBy: by })
    .where(
      and(eq(dataRole.organizationId, organizationId), eq(dataRole.id, id))
    )
    .returning({ kind: dataRole.kind, subject: dataRole.subject })
  return row ? { kind: row.kind, name: await nameOf(db, row) } : null
}

/** Takes a data role away; the subject goes back to the default. Null when the workspace has no such role. */
export async function removeDataRole(
  db: Db,
  organizationId: string,
  id: string
): Promise<{ kind: DataRoleKind; name: string } | null> {
  const [row] = await db
    .delete(dataRole)
    .where(
      and(eq(dataRole.organizationId, organizationId), eq(dataRole.id, id))
    )
    .returning({ kind: dataRole.kind, subject: dataRole.subject })
  return row ? { kind: row.kind, name: await nameOf(db, row) } : null
}

async function nameOf(db: Db, row: { kind: DataRoleKind; subject: string }) {
  if (row.kind === "channel") return row.subject
  const [person] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, row.subject))
    .limit(1)
  return person?.name ?? ""
}

/**
 * What Eve may read when it answers this person, or in this channel (a name with its #): their data role, or the
 * careful default without one. The agent calls it before every query, with the workspace route auth verified.
 */
export async function dataAccessFor(
  db: Db,
  organizationId: string,
  kind: DataRoleKind,
  subject: string
): Promise<Record<DataSourceId, DataAccessLevel>> {
  const key = kind === "channel" ? channelName(subject) : subject
  if (!key) return defaultDataAccess(kind)
  const [row] = await db
    .select({ access: dataRole.access })
    .from(dataRole)
    .where(
      and(
        eq(dataRole.organizationId, organizationId),
        eq(dataRole.kind, kind),
        eq(dataRole.subject, key)
      )
    )
    .limit(1)
  return row ? accessOf(row.access) : defaultDataAccess(kind)
}
