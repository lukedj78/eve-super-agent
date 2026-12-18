import { and, asc, desc, eq, max, sql } from "drizzle-orm"

import type { Db } from "./client.ts"
import { member, user } from "./schema/auth.ts"
import { skill, skillVersion } from "./schema/skills.ts"

// Skills and runbooks (F4), for the skills page and, later, the agent that follows them. Every function takes the
// tenant that route auth verified: a skill and its versions are found only in their workspace. Versions are never
// rewritten: an edit adds one, a rollback points the skill at an earlier one, the agent's edit waits as a proposal.

export const SKILL_NAME_MAX_LENGTH = 80
export const SKILL_TEXT_MAX_LENGTH = 500
export const SKILL_STEP_MAX_LENGTH = 500
export const SKILL_STEPS_MAX = 30

export type SkillStatus = "active" | "draft"

export type SkillSummary = {
  id: string
  name: string
  status: SkillStatus
  currentVersion: number
  uses: number
  /** A version the agent proposed is waiting for review. */
  proposed: boolean
}

export type SkillVersionRecord = {
  version: number
  summary: string
  trigger: string
  steps: string[]
  note: string
  state: "published" | "proposed" | "declined"
  author:
    { kind: "person"; id: string; name: string } | { kind: "agent" } | null
  createdAt: Date
}

export type SkillRecord = Omit<SkillSummary, "proposed"> & {
  current: SkillVersionRecord
  /** Published versions, newest first. */
  versions: SkillVersionRecord[]
  proposal: SkillVersionRecord | null
}

export type SkillInput = {
  summary: string
  trigger: string
  steps: readonly string[]
  note?: string
}

/** A write the skills refuse, named so the caller can say why in its own words. */
export class SkillInputError extends Error {
  readonly code:
    "name" | "duplicate" | "summary" | "trigger" | "steps" | "note" | "version"
  constructor(code: SkillInputError["code"]) {
    super(`Invalid skill ${code}`)
    this.name = "SkillInputError"
    this.code = code
  }
}

function line(text: string, limit: number, code: SkillInputError["code"]) {
  const clean = text.replace(/\s+/g, " ").trim()
  if (!clean || clean.length > limit) throw new SkillInputError(code)
  return clean
}

function cleanInput(input: SkillInput, note: string) {
  const steps = input.steps
    .map((step) => step.replace(/\s+/g, " ").trim())
    .filter(Boolean)
  if (
    steps.length === 0 ||
    steps.length > SKILL_STEPS_MAX ||
    steps.some((step) => step.length > SKILL_STEP_MAX_LENGTH)
  )
    throw new SkillInputError("steps")
  return {
    summary: line(input.summary, SKILL_TEXT_MAX_LENGTH, "summary"),
    trigger: line(input.trigger, SKILL_TEXT_MAX_LENGTH, "trigger"),
    steps,
    note: line(note, SKILL_TEXT_MAX_LENGTH, "note"),
  }
}

const inWorkspace = (organizationId: string, id: string) =>
  and(eq(skill.organizationId, organizationId), eq(skill.id, id))

async function nameTaken(
  db: Db,
  organizationId: string,
  name: string,
  except?: string
) {
  const rows = await db
    .select({ id: skill.id })
    .from(skill)
    .where(
      and(
        eq(skill.organizationId, organizationId),
        sql`lower(${skill.name}) = lower(${name})`
      )
    )
  return rows.some((row) => row.id !== except)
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

/** The workspace's skills by name, each with whether a proposal waits. */
export async function listSkills(
  db: Db,
  organizationId: string
): Promise<SkillSummary[]> {
  const rows = await db
    .select({
      id: skill.id,
      name: skill.name,
      status: skill.status,
      currentVersion: skill.currentVersion,
      uses: skill.uses,
      // Qualified by hand: inside one table's select, drizzle writes columns without their table.
      proposed: sql<boolean>`exists (select 1 from "skill_version" "sv" where "sv"."skill_id" = "skill"."id" and "sv"."state" = 'proposed')`,
    })
    .from(skill)
    .where(eq(skill.organizationId, organizationId))
    .orderBy(sql`lower(${skill.name})`, asc(skill.id))
  return rows.map((row) => ({ ...row, proposed: Boolean(row.proposed) }))
}

/** One skill with its current version, its history and the proposal waiting, if any. Null when not in the workspace. */
export async function getSkill(
  db: Db,
  organizationId: string,
  id: string
): Promise<SkillRecord | null> {
  const [head] = await db
    .select({
      id: skill.id,
      name: skill.name,
      status: skill.status,
      currentVersion: skill.currentVersion,
      uses: skill.uses,
    })
    .from(skill)
    .where(inWorkspace(organizationId, id))
    .limit(1)
  if (!head) return null
  const rows = await db
    .select({
      version: skillVersion.version,
      summary: skillVersion.summary,
      trigger: skillVersion.trigger,
      steps: skillVersion.steps,
      note: skillVersion.note,
      state: skillVersion.state,
      authorId: skillVersion.authorId,
      authorName: user.name,
      byAgent: skillVersion.byAgent,
      createdAt: skillVersion.createdAt,
    })
    .from(skillVersion)
    .leftJoin(user, eq(user.id, skillVersion.authorId))
    .where(
      and(
        eq(skillVersion.organizationId, organizationId),
        eq(skillVersion.skillId, id)
      )
    )
    .orderBy(desc(skillVersion.version))
  const versions: SkillVersionRecord[] = rows.map((row) => ({
    version: row.version,
    summary: row.summary,
    trigger: row.trigger,
    steps: row.steps,
    note: row.note,
    state: row.state,
    author: row.byAgent
      ? { kind: "agent" }
      : row.authorId && row.authorName
        ? { kind: "person", id: row.authorId, name: row.authorName }
        : null,
    createdAt: new Date(row.createdAt),
  }))
  const current = versions.find((v) => v.version === head.currentVersion)
  if (!current) return null
  return {
    ...head,
    current,
    versions: versions.filter((v) => v.state === "published"),
    proposal: versions.find((v) => v.state === "proposed") ?? null,
  }
}

/** Writes a new skill, its first version published and followed at once unless it is a draft. */
export async function createSkill(
  db: Db,
  organizationId: string,
  actor: { userId: string },
  input: SkillInput & { name: string; status?: SkillStatus }
): Promise<SkillRecord> {
  await assertMember(db, organizationId, actor.userId)
  const name = line(input.name, SKILL_NAME_MAX_LENGTH, "name")
  if (await nameTaken(db, organizationId, name))
    throw new SkillInputError("duplicate")
  const values = cleanInput(input, input.note?.trim() || "First version")
  const id = crypto.randomUUID()
  await db.transaction(async (tx) => {
    await tx.insert(skill).values({
      id,
      organizationId,
      name,
      status: input.status ?? "active",
      currentVersion: 1,
    })
    await tx.insert(skillVersion).values({
      id: crypto.randomUUID(),
      organizationId,
      skillId: id,
      version: 1,
      ...values,
      authorId: actor.userId,
    })
  })
  return (await getSkill(db, organizationId, id))!
}

/**
 * A new version of a skill. A person's is published and followed at once; the agent's waits as the one proposal (a
 * newer one replaces it). Null when the workspace has no such skill.
 */
export async function editSkill(
  db: Db,
  organizationId: string,
  id: string,
  actor: { userId: string } | { agent: true },
  input: SkillInput & { name?: string; status?: SkillStatus; note: string }
): Promise<SkillRecord | null> {
  if ("userId" in actor) await assertMember(db, organizationId, actor.userId)
  const values = cleanInput(input, input.note)
  const name =
    input.name === undefined
      ? undefined
      : line(input.name, SKILL_NAME_MAX_LENGTH, "name")
  if (name && (await nameTaken(db, organizationId, name, id)))
    throw new SkillInputError("duplicate")
  const found = await db.transaction(async (tx) => {
    const [head] = await tx
      .select({ id: skill.id })
      .from(skill)
      .where(inWorkspace(organizationId, id))
      .for("update")
    if (!head) return false
    const [top] = await tx
      .select({ last: max(skillVersion.version) })
      .from(skillVersion)
      .where(eq(skillVersion.skillId, id))
    const version = (top?.last ?? 0) + 1
    const agent = !("userId" in actor)
    if (agent)
      await tx
        .update(skillVersion)
        .set({ state: "declined" })
        .where(
          and(eq(skillVersion.skillId, id), eq(skillVersion.state, "proposed"))
        )
    await tx.insert(skillVersion).values({
      id: crypto.randomUUID(),
      organizationId,
      skillId: id,
      version,
      ...values,
      state: agent ? "proposed" : "published",
      authorId: agent ? null : actor.userId,
      byAgent: agent,
    })
    if (!agent)
      await tx
        .update(skill)
        .set({
          currentVersion: version,
          ...(name ? { name } : {}),
          ...(input.status ? { status: input.status } : {}),
        })
        .where(inWorkspace(organizationId, id))
    return true
  })
  return found ? getSkill(db, organizationId, id) : null
}

/** Keeps or turns down the agent's proposal: kept, it is published and followed. Null when there is none. */
export async function reviewSkillProposal(
  db: Db,
  organizationId: string,
  id: string,
  keep: boolean
): Promise<SkillRecord | null> {
  const [proposal] = await db
    .select({ id: skillVersion.id, version: skillVersion.version })
    .from(skillVersion)
    .innerJoin(skill, eq(skill.id, skillVersion.skillId))
    .where(
      and(inWorkspace(organizationId, id), eq(skillVersion.state, "proposed"))
    )
    .limit(1)
  if (!proposal) return null
  await db.transaction(async (tx) => {
    await tx
      .update(skillVersion)
      .set({ state: keep ? "published" : "declined" })
      .where(eq(skillVersion.id, proposal.id))
    if (keep)
      await tx
        .update(skill)
        .set({ currentVersion: proposal.version })
        .where(inWorkspace(organizationId, id))
  })
  return getSkill(db, organizationId, id)
}

/** Points the skill at an earlier published version; the later ones stay in the history. Null when not found. */
export async function rollbackSkill(
  db: Db,
  organizationId: string,
  id: string,
  version: number
): Promise<SkillRecord | null> {
  const [target] = await db
    .select({ version: skillVersion.version })
    .from(skillVersion)
    .innerJoin(skill, eq(skill.id, skillVersion.skillId))
    .where(
      and(
        inWorkspace(organizationId, id),
        eq(skillVersion.version, version),
        eq(skillVersion.state, "published")
      )
    )
    .limit(1)
  if (!target) {
    const [exists] = await db
      .select({ id: skill.id })
      .from(skill)
      .where(inWorkspace(organizationId, id))
    if (exists) throw new SkillInputError("version")
    return null
  }
  await db
    .update(skill)
    .set({ currentVersion: version })
    .where(inWorkspace(organizationId, id))
  return getSkill(db, organizationId, id)
}

/** Deletes a skill and every version of it. False when the workspace has none with that id. */
export async function deleteSkill(db: Db, organizationId: string, id: string) {
  const deleted = await db
    .delete(skill)
    .where(inWorkspace(organizationId, id))
    .returning({ id: skill.id })
  return deleted.length > 0
}

export type FollowedSkill = {
  id: string
  name: string
  version: number
  summary: string
  trigger: string
  steps: string[]
  note: string
}

/**
 * The skills the agent follows in a workspace: the active ones, each at its current published version (a draft, or the
 * agent's own proposal, is never followed). Read before each turn.
 */
export async function followedSkills(
  db: Db,
  organizationId: string
): Promise<FollowedSkill[]> {
  return db
    .select({
      id: skill.id,
      name: skill.name,
      version: skillVersion.version,
      summary: skillVersion.summary,
      trigger: skillVersion.trigger,
      steps: skillVersion.steps,
      note: skillVersion.note,
    })
    .from(skill)
    .innerJoin(
      skillVersion,
      and(
        eq(skillVersion.skillId, skill.id),
        eq(skillVersion.organizationId, organizationId),
        eq(skillVersion.version, skill.currentVersion),
        eq(skillVersion.state, "published")
      )
    )
    .where(
      and(eq(skill.organizationId, organizationId), eq(skill.status, "active"))
    )
    .orderBy(sql`lower(${skill.name})`, asc(skill.id))
}
