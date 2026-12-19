import {
  type Db,
  recordServiceCheck,
  workspacesDueForCheck,
} from "@eve-super-agent/db"
import { sql } from "drizzle-orm"

// The service check on Eve's schedule (E12): the app's database and Eve behind the app's own address, asked every five
// minutes, so Service status has a check between visits. The same check as the page: the database answers and the
// agent says it is ready; under 800 ms OK, over it slow, no answer in five seconds failed. A service that answers but
// is still starting is not a failure, and nothing is recorded. Each workspace whose last check is old gets this one.

const TIMEOUT_MS = 5000

export type ServiceCheckRun = { waking: boolean; recorded: number }

export async function checkService(
  db: Db,
  appUrl: string,
  now: Date = new Date()
): Promise<ServiceCheckRun> {
  const started = performance.now()
  let latencyMs: number | null = null
  try {
    await db.execute(sql`select 1`)
    const answer = await fetch(new URL("/eve/v1/health", appUrl), {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = (await answer.json().catch(() => null)) as {
      status?: unknown
    } | null
    if (answer.ok && body?.status === "ready")
      latencyMs = performance.now() - started
    else if (body?.status) return { waking: true, recorded: 0 }
  } catch {
    latencyMs = null
  }
  const due = await workspacesDueForCheck(db, now)
  for (const id of due) await recordServiceCheck(db, id, latencyMs, now)
  return { waking: false, recorded: due.length }
}
