import { randomUUID } from "node:crypto"

import { and, asc, eq } from "drizzle-orm"

import type { Db } from "./client.ts"
import { dataModel, type DataModelColumn } from "./schema/data-catalogue.ts"

// The data catalogue (F10). Owners and admins document the tables of the company's data that Eve may read: what each
// holds, where it lives, its columns and the questions it answers, and whether Eve may query it freely, only after
// asking, or never. A new model starts at "ask". Reading the documentation before a query and running the query are
// the agent's part (a separate step). Every read and write is for one workspace.

export const MODEL_ACCESS = ["allowed", "ask", "blocked"] as const
export type ModelAccessId = (typeof MODEL_ACCESS)[number]
export const isModelAccess = (value: unknown): value is ModelAccessId =>
  typeof value === "string" &&
  (MODEL_ACCESS as readonly string[]).includes(value)

type Field =
  "name" | "taken" | "description" | "location" | "columns" | "examples"

export class DataModelInputError extends Error {
  readonly field: Field
  constructor(field: Field) {
    super(`Data model: invalid ${field}`)
    this.field = field
  }
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*){0,2}$/
const COLUMN = /^[A-Za-z_][A-Za-z0-9_]*$/

/** A model's name as a warehouse writes it (`orders`, `analytics.orders`); null when it is not one. */
export function dataModelName(raw: unknown): string | null {
  const value = String(raw ?? "").trim()
  return value.length <= 80 && IDENTIFIER.test(value) ? value : null
}

/**
 * Columns written one per line, `name type what it means` (a dash or colon before the meaning is fine); null when a
 * line has no type or a name that is not a column name, or there are more than 200.
 */
export function parseModelColumns(raw: unknown): DataModelColumn[] | null {
  const lines = String(raw ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > 200) return null
  const columns: DataModelColumn[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const match = /^(\S+)\s+(\S+)(?:\s+(?:[-–—:]\s*)?(.*))?$/.exec(line)
    if (!match) return null
    const [, name = "", type = "", description = ""] = match
    if (!COLUMN.test(name) || name.length > 64 || type.length > 40) return null
    if (seen.has(name.toLowerCase())) return null
    seen.add(name.toLowerCase())
    columns.push({ name, type, description: description.trim().slice(0, 200) })
  }
  return columns
}

/** The columns as the dialog shows them, one per line. */
export function modelColumnsText(columns: readonly DataModelColumn[]) {
  return columns
    .map((column) =>
      [column.name, column.type, column.description].filter(Boolean).join(" ")
    )
    .join("\n")
}

function parseExamples(raw: unknown): string[] | null {
  const lines = String(raw ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]\s*/, ""))
    .filter(Boolean)
  if (lines.length > 10 || lines.some((line) => line.length > 200)) return null
  return [...new Set(lines)]
}

export type DataModelDraft = {
  name: string
  description: string
  location: string
  columns: string
  examples: string
}

function checked(draft: DataModelDraft) {
  const name = dataModelName(draft?.name)
  if (!name) throw new DataModelInputError("name")
  const description = String(draft?.description ?? "").trim()
  if (description.length > 500) throw new DataModelInputError("description")
  const location = String(draft?.location ?? "").trim()
  if (location.length > 80) throw new DataModelInputError("location")
  const columns = parseModelColumns(draft?.columns)
  if (!columns) throw new DataModelInputError("columns")
  const examples = parseExamples(draft?.examples)
  if (!examples) throw new DataModelInputError("examples")
  return {
    name,
    key: name.toLowerCase(),
    description,
    location,
    columns,
    examples,
  }
}

export type DataModelSummary = {
  id: string
  name: string
  description: string
  columns: number
  access: ModelAccessId
}

export type DataModelRecord = DataModelSummary & {
  location: string
  rowCount: number | null
  updatedAt: Date
  columnList: DataModelColumn[]
  examples: string[]
}

const toRecord = (row: typeof dataModel.$inferSelect): DataModelRecord => ({
  id: row.id,
  name: row.name,
  description: row.description,
  columns: row.columns.length,
  access: row.access,
  location: row.location,
  rowCount: row.rowCount,
  updatedAt: row.updatedAt,
  columnList: row.columns,
  examples: row.examples,
})

/** The workspace's models, by name. */
export async function listDataModels(
  db: Db,
  organizationId: string
): Promise<DataModelRecord[]> {
  const rows = await db
    .select()
    .from(dataModel)
    .where(eq(dataModel.organizationId, organizationId))
    .orderBy(asc(dataModel.key))
  return rows.map(toRecord)
}

async function nameTaken(
  db: Db,
  organizationId: string,
  key: string,
  except?: string
) {
  const [row] = await db
    .select({ id: dataModel.id })
    .from(dataModel)
    .where(
      and(eq(dataModel.organizationId, organizationId), eq(dataModel.key, key))
    )
  return Boolean(row && row.id !== except)
}

/** Documents a model, at "ask" until someone says otherwise; its id. */
export async function addDataModel(
  db: Db,
  organizationId: string,
  userId: string,
  draft: DataModelDraft
): Promise<string> {
  const value = checked(draft)
  if (await nameTaken(db, organizationId, value.key))
    throw new DataModelInputError("taken")
  const id = randomUUID()
  await db
    .insert(dataModel)
    .values({ id, organizationId, addedBy: userId, ...value })
  return id
}

/** Rewrites a model's documentation; false when it is not in this workspace. */
export async function updateDataModel(
  db: Db,
  organizationId: string,
  id: string,
  draft: DataModelDraft
): Promise<boolean> {
  const value = checked(draft)
  if (await nameTaken(db, organizationId, value.key, id))
    throw new DataModelInputError("taken")
  const rows = await db
    .update(dataModel)
    .set({ ...value, updatedAt: new Date() })
    .where(
      and(eq(dataModel.organizationId, organizationId), eq(dataModel.id, id))
    )
    .returning({ id: dataModel.id })
  return rows.length > 0
}

/** Whether Eve may query it; the model's name, or null when it is not in this workspace or the access is unknown. */
export async function setDataModelAccess(
  db: Db,
  organizationId: string,
  id: string,
  access: unknown
): Promise<string | null> {
  if (!isModelAccess(access)) return null
  const rows = await db
    .update(dataModel)
    .set({ access })
    .where(
      and(eq(dataModel.organizationId, organizationId), eq(dataModel.id, id))
    )
    .returning({ name: dataModel.name })
  return rows[0]?.name ?? null
}

/** Removes a model's documentation; its name, or null when it is not in this workspace. */
export async function removeDataModel(
  db: Db,
  organizationId: string,
  id: string
): Promise<string | null> {
  const rows = await db
    .delete(dataModel)
    .where(
      and(eq(dataModel.organizationId, organizationId), eq(dataModel.id, id))
    )
    .returning({ name: dataModel.name })
  return rows[0]?.name ?? null
}
