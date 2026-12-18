import { randomUUID } from "node:crypto"

import { and, desc, eq, inArray } from "drizzle-orm"

import type { Db } from "./client.ts"
import { CORE_MODULES, OPTIONAL_MODULES } from "./modules.ts"
import { evalResult, evalRun } from "./schema/evals.ts"

// Evals per module (H11). `eve eval` runs from the command line; its reporter (apps/agent/evals) opens a run, records
// each eval's verdict under the module it tests and closes the run. The page reads the latest finished run against
// each module's target, the change since the finished run before, and a run under way. An eval belongs to the module
// named by the first folder of its id (`knowledge/cites-sources` → knowledge); the rest count as chat.

export const EVAL_MODULES = [...CORE_MODULES, ...OPTIONAL_MODULES] as const
export type EvalModule = (typeof EVAL_MODULES)[number]
export const EVAL_VERDICTS = ["passed", "failed", "scored", "skipped"] as const
export type EvalVerdict = (typeof EVAL_VERDICTS)[number]

/** Pass rate each module should hold before a release; the module manifest (T-19) will carry its own. */
export const EVAL_TARGETS: Record<EvalModule, number> = {
  chat: 95,
  knowledge: 90,
  browser: 90,
  code: 90,
  watches: 85,
  analyst: 90,
  support: 85,
  voice: 85,
}

/** A run left `running` longer than this was cut off: the page stops showing it as under way. */
const STALE_MS = 6 * 60 * 60 * 1000

export function evalModule(evalId: string): EvalModule {
  const first = String(evalId).split("/")[0] ?? ""
  return (EVAL_MODULES as readonly string[]).includes(first)
    ? (first as EvalModule)
    : "chat"
}

export async function startEvalRun(
  db: Db,
  input: { total: number; target: string }
): Promise<string> {
  const id = randomUUID()
  await db.insert(evalRun).values({
    id,
    total: Math.max(0, Math.floor(input.total)),
    target: String(input.target).slice(0, 40),
  })
  return id
}

export async function recordEvalResult(
  db: Db,
  runId: string,
  input: { evalId: string; verdict: EvalVerdict; attempt?: number }
): Promise<void> {
  if (!(EVAL_VERDICTS as readonly string[]).includes(input.verdict))
    throw new Error(`Unknown verdict: ${String(input.verdict)}`)
  await db.insert(evalResult).values({
    id: randomUUID(),
    runId,
    evalId: String(input.evalId).slice(0, 200),
    module: evalModule(input.evalId),
    attempt: input.attempt ?? 1,
    verdict: input.verdict,
  })
}

export async function finishEvalRun(db: Db, runId: string): Promise<void> {
  await db
    .update(evalRun)
    .set({ status: "finished", finishedAt: new Date() })
    .where(eq(evalRun.id, runId))
}

export type ModuleScore = {
  module: EvalModule
  passRate: number
  /** Points since the finished run before; 0 when the module was not in it. */
  change: number
  cases: number
  target: number
}

export type RunSummary = {
  id: string
  finishedAt: Date
  cases: number
  passRate: number
  failing: number
}

export type EvalOverview = {
  latest: (RunSummary & { change: number }) | null
  modules: ModuleScore[]
  /** Evals that did not pass in the latest run, by id. */
  failing: {
    evalId: string
    module: EvalModule
    verdict: "failed" | "scored"
  }[]
  earlier: RunSummary[]
  running: { done: number; total: number } | null
}

const rate = (passed: number, counted: number) =>
  counted ? Math.round((passed / counted) * 100) : 0

type Row = { runId: string; evalId: string; module: string; verdict: string }

function scores(rows: Row[]) {
  const byModule = new Map<string, { passed: number; counted: number }>()
  for (const row of rows) {
    if (row.verdict === "skipped") continue
    const score = byModule.get(row.module) ?? { passed: 0, counted: 0 }
    score.counted += 1
    if (row.verdict === "passed") score.passed += 1
    byModule.set(row.module, score)
  }
  return byModule
}

/** What H11 shows: the latest finished run per module against its target, the runs before it, and one under way. */
export async function getEvalOverview(db: Db): Promise<EvalOverview> {
  const runs = await db
    .select()
    .from(evalRun)
    .orderBy(desc(evalRun.startedAt))
    .limit(20)
  const finished = runs.filter((run) => run.status === "finished").slice(0, 6)
  const open = runs.find(
    (run) =>
      run.status === "running" &&
      Date.now() - run.startedAt.getTime() < STALE_MS &&
      (!finished[0] || run.startedAt > finished[0].startedAt)
  )
  const ids = [...finished.map((run) => run.id), ...(open ? [open.id] : [])]
  const rows: Row[] = ids.length
    ? await db
        .select({
          runId: evalResult.runId,
          evalId: evalResult.evalId,
          module: evalResult.module,
          verdict: evalResult.verdict,
        })
        .from(evalResult)
        .where(inArray(evalResult.runId, ids))
    : []
  const summaries: RunSummary[] = finished.map((run) => {
    const mine = rows.filter(
      (row) => row.runId === run.id && row.verdict !== "skipped"
    )
    const passed = mine.filter((row) => row.verdict === "passed").length
    return {
      id: run.id,
      finishedAt: run.finishedAt ?? run.startedAt,
      cases: mine.length,
      passRate: rate(passed, mine.length),
      failing: mine.length - passed,
    }
  })
  const running = open
    ? {
        done: rows.filter((row) => row.runId === open.id).length,
        total: open.total,
      }
    : null
  const [latest, before] = summaries
  if (!latest)
    return { latest: null, modules: [], failing: [], earlier: [], running }
  const now = scores(rows.filter((row) => row.runId === latest.id))
  const then = before
    ? scores(rows.filter((row) => row.runId === before.id))
    : new Map()
  const modules: ModuleScore[] = EVAL_MODULES.flatMap((module) => {
    const score = now.get(module)
    if (!score) return []
    const passRate = rate(score.passed, score.counted)
    const past = then.get(module)
    return [
      {
        module,
        passRate,
        change: past ? passRate - rate(past.passed, past.counted) : 0,
        cases: score.counted,
        target: EVAL_TARGETS[module],
      },
    ]
  })
  return {
    latest: {
      ...latest,
      change: before ? latest.passRate - before.passRate : 0,
    },
    modules,
    failing: rows
      .filter(
        (row) =>
          row.runId === latest.id &&
          (row.verdict === "failed" || row.verdict === "scored")
      )
      .map((row) => ({
        evalId: row.evalId,
        module: evalModule(row.evalId),
        verdict: row.verdict as "failed" | "scored",
      }))
      .sort((a, b) => a.evalId.localeCompare(b.evalId)),
    earlier: summaries.slice(1),
    running,
  }
}

/** Takes away runs older than the latest `keep` finished ones, with their results. */
export async function pruneEvalRuns(db: Db, keep = 50): Promise<number> {
  const old = await db
    .select({ id: evalRun.id })
    .from(evalRun)
    .where(and(eq(evalRun.status, "finished")))
    .orderBy(desc(evalRun.startedAt))
    .offset(keep)
  if (!old.length) return 0
  await db.delete(evalRun).where(
    inArray(
      evalRun.id,
      old.map((run) => run.id)
    )
  )
  return old.length
}
