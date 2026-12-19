import { createSign } from "node:crypto"

// The company's data warehouse (E7), for the analyst module: a read-only query, its cost before it runs, and its rows
// after. Two kinds, chosen by EVE_WAREHOUSE: "bigquery" (a service account's key in EVE_WAREHOUSE_BIGQUERY_KEY; a dry
// run gives the bytes the query reads, billed on demand) and "postgres" (EVE_WAREHOUSE_URL, best with a read-only role;
// EXPLAIN gives the rows it reads, and the query runs in a read-only transaction). Nothing runs without one of them.
// Every query is one SELECT (or WITH … SELECT), and the tables it reads come from the warehouse's own plan, never from
// the text: the tool checks them against the data catalogue.

export type WarehouseKind = "bigquery" | "postgres"

export class WarehouseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "WarehouseError"
  }
}

export type QueryEstimate = {
  /** The tables the query reads, as the warehouse names them (`dataset.table`, `schema.table`). */
  tables: string[]
  /** What running it costs, in dollars. */
  dollars: number
  /** The rows it reads, when the warehouse says. */
  rows: number | null
  bytes: number | null
  seconds: number
}

export type QueryResult = {
  columns: string[]
  rows: unknown[][]
  /** What it cost, in dollars, as billed. */
  dollars: number
}

export function warehouseKind(): WarehouseKind | null {
  const kind = process.env.EVE_WAREHOUSE?.trim()
  if (kind === "bigquery")
    return process.env.EVE_WAREHOUSE_BIGQUERY_KEY ? "bigquery" : null
  if (kind === "postgres")
    return process.env.EVE_WAREHOUSE_URL ? "postgres" : null
  return null
}

const ROW_CAP = 200

/** The query as it runs: comments out, one statement, a SELECT or WITH; refused otherwise. */
export function readOnlySql(raw: string): string {
  const sql = raw
    .replace(/--[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .trim()
    .replace(/;\s*$/, "")
  if (!sql) throw new WarehouseError("The query is empty.")
  if (sql.includes(";"))
    throw new WarehouseError("Run one statement at a time.")
  if (!/^(select|with)\b/i.test(sql))
    throw new WarehouseError(
      "Only a SELECT reads the warehouse: Eve never changes its data."
    )
  return sql
}

/** The tables a query reads and what it costs, before it runs. */
export async function estimateQuery(raw: string): Promise<QueryEstimate> {
  const sql = readOnlySql(raw)
  const kind = warehouseKind()
  if (kind === "bigquery") return bigQueryEstimate(sql)
  if (kind === "postgres") return postgresEstimate(sql)
  throw new WarehouseError("No data warehouse is connected.")
}

/** Runs the query and reads its first rows. */
export async function runQuery(
  raw: string,
  maxDollars: number
): Promise<QueryResult> {
  const sql = readOnlySql(raw)
  const kind = warehouseKind()
  if (kind === "bigquery") return bigQueryRun(sql, maxDollars)
  if (kind === "postgres") return postgresRun(sql)
  throw new WarehouseError("No data warehouse is connected.")
}

// Postgres ---------------------------------------------------------------------------------------------------------

type PlanNode = {
  "Node Type"?: string
  "Relation Name"?: string
  Schema?: string
  "Plan Rows"?: number
  "Total Cost"?: number
  Plans?: PlanNode[]
}

async function postgres<T>(
  work: (query: (text: string) => Promise<{ rows: unknown[]; fields: { name: string }[] }>) => Promise<T>
): Promise<T> {
  const { default: pg } = await import("pg")
  const client = new pg.Client({
    connectionString: process.env.EVE_WAREHOUSE_URL,
    statement_timeout: 60_000,
    query_timeout: 70_000,
    connectionTimeoutMillis: 10_000,
  })
  await client.connect()
  try {
    await client.query("BEGIN TRANSACTION READ ONLY")
    try {
      return await work(async (text) => {
        const result = await client.query({ text, rowMode: "array" })
        return { rows: result.rows, fields: result.fields }
      })
    } finally {
      await client.query("ROLLBACK").catch(() => undefined)
    }
  } catch (error) {
    if (error instanceof WarehouseError) throw error
    throw new WarehouseError(
      `The warehouse refused the query: ${error instanceof Error ? error.message : String(error)}`
    )
  } finally {
    await client.end().catch(() => undefined)
  }
}

function walk(node: PlanNode, visit: (node: PlanNode) => void) {
  visit(node)
  for (const child of node.Plans ?? []) walk(child, visit)
}

async function postgresEstimate(sql: string): Promise<QueryEstimate> {
  return postgres(async (query) => {
    const { rows } = await query(`EXPLAIN (VERBOSE, FORMAT JSON) ${sql}`)
    const raw = (rows[0] as unknown[])[0]
    const plan = (
      (typeof raw === "string" ? JSON.parse(raw) : raw) as { Plan: PlanNode }[]
    )[0]!.Plan
    const tables = new Set<string>()
    let read = 0
    walk(plan, (node) => {
      if (!node["Relation Name"]) return
      tables.add(
        node.Schema && node.Schema !== "public"
          ? `${node.Schema}.${node["Relation Name"]}`
          : node["Relation Name"]
      )
      read += node["Plan Rows"] ?? 0
    })
    return {
      tables: [...tables],
      dollars: 0,
      rows: Math.round(read),
      bytes: null,
      seconds: Math.max(1, Math.round((plan["Total Cost"] ?? 0) / 50_000)),
    }
  })
}

async function postgresRun(sql: string): Promise<QueryResult> {
  return postgres(async (query) => {
    const { rows, fields } = await query(
      `SELECT * FROM (${sql}) AS eve_query LIMIT ${ROW_CAP}`
    )
    return {
      columns: fields.map((field) => field.name),
      rows: rows as unknown[][],
      dollars: 0,
    }
  })
}

// BigQuery ---------------------------------------------------------------------------------------------------------

type ServiceAccount = {
  client_email: string
  private_key: string
  project_id: string
}

/** On-demand price per TiB read, unless the workspace pays another. */
const pricePerTiB = () =>
  Number(process.env.EVE_WAREHOUSE_PRICE_PER_TIB ?? "6.25") || 6.25
const TIB = 2 ** 40

function serviceAccount(): ServiceAccount {
  try {
    const key = JSON.parse(
      process.env.EVE_WAREHOUSE_BIGQUERY_KEY ?? ""
    ) as Partial<ServiceAccount>
    if (key.client_email && key.private_key && key.project_id)
      return key as ServiceAccount
  } catch {
    // Reported below.
  }
  throw new WarehouseError("The warehouse's key is not a service account key.")
}

let token: { value: string; until: number } | null = null

async function bigQueryToken(): Promise<string> {
  if (token && token.until > Date.now() + 60_000) return token.value
  const account = serviceAccount()
  const now = Math.floor(Date.now() / 1000)
  const part = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url")
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/bigquery",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(account.private_key, "base64url")
  const response = await fetch(
    process.env.EVE_WAREHOUSE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${unsigned}.${signature}`,
      }),
      signal: AbortSignal.timeout(15_000),
    }
  )
  const body = (await response.json().catch(() => null)) as {
    access_token?: string
    expires_in?: number
  } | null
  if (!response.ok || !body?.access_token)
    throw new WarehouseError("The warehouse did not accept its key.")
  token = {
    value: body.access_token,
    until: Date.now() + (body.expires_in ?? 3600) * 1000,
  }
  return token.value
}

async function bigQuery<T>(path: string, body?: unknown): Promise<T> {
  const account = serviceAccount()
  const base = (
    process.env.EVE_WAREHOUSE_API_URL ??
    "https://bigquery.googleapis.com/bigquery/v2"
  ).replace(/\/$/, "")
  const response = await fetch(
    `${base}/projects/${encodeURIComponent(account.project_id)}${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: {
        authorization: `Bearer ${await bigQueryToken()}`,
        "content-type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(90_000),
    }
  )
  const answer = (await response.json().catch(() => null)) as
    | (T & { error?: { message?: string } })
    | null
  if (!response.ok || !answer)
    throw new WarehouseError(
      `The warehouse refused the query: ${answer?.error?.message ?? `HTTP ${response.status}`}`
    )
  return answer
}

async function bigQueryEstimate(sql: string): Promise<QueryEstimate> {
  const job = await bigQuery<{
    statistics?: {
      totalBytesProcessed?: string
      query?: {
        statementType?: string
        referencedTables?: { datasetId: string; tableId: string }[]
      }
    }
  }>("/jobs", {
    configuration: {
      dryRun: true,
      query: { query: sql, useLegacySql: false },
    },
  })
  const stats = job.statistics?.query
  if (stats?.statementType && stats.statementType !== "SELECT")
    throw new WarehouseError(
      "Only a SELECT reads the warehouse: Eve never changes its data."
    )
  const bytes = Number(job.statistics?.totalBytesProcessed ?? 0)
  return {
    tables: (stats?.referencedTables ?? []).map(
      (table) => `${table.datasetId}.${table.tableId}`
    ),
    dollars: (bytes / TIB) * pricePerTiB(),
    rows: null,
    bytes,
    seconds: Math.max(1, Math.round(bytes / 2e9)),
  }
}

type BigQueryRows = {
  jobComplete?: boolean
  jobReference?: { jobId: string; location?: string }
  schema?: { fields: { name: string }[] }
  rows?: { f: { v: unknown }[] }[]
  totalBytesBilled?: string
}

async function bigQueryRun(
  sql: string,
  maxDollars: number
): Promise<QueryResult> {
  const maximumBytesBilled = String(
    Math.max(10 * 2 ** 20, Math.ceil((maxDollars / pricePerTiB()) * TIB))
  )
  let result = await bigQuery<BigQueryRows>("/queries", {
    query: sql,
    useLegacySql: false,
    maxResults: ROW_CAP,
    timeoutMs: 60_000,
    maximumBytesBilled,
  })
  const deadline = Date.now() + 120_000
  while (!result.jobComplete && result.jobReference) {
    if (Date.now() > deadline)
      throw new WarehouseError("The query took too long and was left.")
    const { jobId, location } = result.jobReference
    result = await bigQuery<BigQueryRows>(
      `/queries/${encodeURIComponent(jobId)}?maxResults=${ROW_CAP}&timeoutMs=30000${location ? `&location=${encodeURIComponent(location)}` : ""}`
    )
  }
  return {
    columns: (result.schema?.fields ?? []).map((field) => field.name),
    rows: (result.rows ?? []).map((row) => row.f.map((cell) => cell.v)),
    dollars: (Number(result.totalBytesBilled ?? 0) / TIB) * pricePerTiB(),
  }
}

// What the card shows ----------------------------------------------------------------------------------------------

export const dollars = (value: number) =>
  value > 0 && value < 0.01 ? "under $0.01" : `$${value.toFixed(2)}`

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
})

export function costLine(estimate: QueryEstimate) {
  const rows =
    estimate.rows !== null
      ? `${compact.format(estimate.rows)} rows`
      : estimate.bytes !== null
        ? `${compact.format(estimate.bytes)} bytes`
        : "unknown"
  return {
    estimate: estimate.dollars > 0 ? dollars(estimate.dollars) : "no charge",
    rows,
    time:
      estimate.seconds <= 1 ? "about a second" : `about ${estimate.seconds} s`,
  }
}

/** The dollars a cost line says, or 0 for "no charge". */
export function dollarsOf(text: string): number {
  if (/under \$0\.01/.test(text)) return 0.01
  const match = /\$\s*([\d,]+(?:\.\d+)?)/.exec(text)
  return match ? Number(match[1]!.replaceAll(",", "")) : 0
}

const cell = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "—"
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const text = typeof value === "object" ? JSON.stringify(value) : String(value)
  return text.slice(0, 120)
}

const numeric = (value: unknown) =>
  typeof value === "number" ||
  typeof value === "bigint" ||
  (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim()))

/** The rows as the answer card draws them: the table (8 columns, 60 rows) and a bar per row. */
export function answerOf(result: QueryResult) {
  const columns = result.columns.slice(0, 8)
  const rows = result.rows.slice(0, 60).map((row) => row.slice(0, 8))
  const valueAt = columns.findIndex(
    (_, index) => rows.length > 0 && rows.every((row) => numeric(row[index]))
  )
  const labelAt = Math.max(
    0,
    columns.findIndex((_, index) => index !== valueAt)
  )
  const bars = rows.slice(0, 24).map((row) => {
    const value = valueAt >= 0 ? Number(row[valueAt]) : 1
    return {
      label: cell(row[labelAt]).slice(0, 40),
      value: Math.max(0, value),
      display: valueAt >= 0 ? cell(row[valueAt]) : "1",
    }
  })
  return {
    head: columns.map((column) => column.slice(0, 60) || "—"),
    rows: rows.length
      ? rows.map((row) => row.map(cell))
      : [columns.map((_, index) => (index === 0 ? "No rows" : "—"))],
    bars: bars.length ? bars : [{ label: "No rows", value: 0, display: "0" }],
  }
}
