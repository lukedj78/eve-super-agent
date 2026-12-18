import "server-only"

import { getDb, getEvalOverview } from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type {
  EvalResult,
  EvalRun,
  FailingEval,
} from "@/components/screens/admin/h11-evals"
import { isManager } from "@/lib/admin/audit"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionTenant } from "@/lib/session"

// Evals (H11) as the page shows them: the latest finished run per module against its target, its failing evals, the
// runs before it and one under way, with times in the viewer's time zone. Owners and admins only; the runs belong to
// the deployment (they test the agent, not a workspace's data) and are recorded by `eve eval` from the command line.

export type EvalsPage = {
  results: EvalResult[]
  run?: EvalRun
  failing: FailingEval[]
  earlier: EvalRun[]
  running?: { done: number; total: number }
}

/** H11, for owners and admins; null for a member. */
export async function getEvalsPage(): Promise<EvalsPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const [overview, timeZone, format] = await Promise.all([
    getEvalOverview(getDb()),
    personTimeZone(tenant.userId),
    getFormatter(),
  ])
  const when = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
  const summary = (run: {
    finishedAt: Date
    cases: number
    passRate: number
    failing: number
  }) => ({
    when: when(run.finishedAt),
    cases: run.cases,
    passRate: run.passRate,
    failing: run.failing,
  })
  return {
    results: overview.modules,
    run: overview.latest
      ? { ...summary(overview.latest), change: overview.latest.change }
      : undefined,
    failing: overview.failing,
    earlier: overview.earlier.map((run) => ({ ...summary(run), change: 0 })),
    running: overview.running ?? undefined,
  }
}
