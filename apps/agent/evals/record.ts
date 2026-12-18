import {
  finishEvalRun,
  getDb,
  recordEvalResult,
  startEvalRun,
} from "@eve-super-agent/db"
import type { EvalReporter } from "eve/evals/reporters"

// Records each `eve eval` run in the database the web app reads, for the Evals page (H11): a run opens before the
// first eval, each eval's verdict lands as it completes (so the page shows progress), and the run closes at the end.
// Only the verdicts are kept: no prompts, outputs or target address. A database that cannot be reached never fails
// the run; the reporter says so on stderr and the console summary stays the record.

export function recordReporter(): EvalReporter {
  let runId: string | null = null
  const safely = async (step: string, write: () => Promise<void>) => {
    try {
      await write()
    } catch (error) {
      console.error(
        `[evals] could not record ${step}: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }
  return {
    onRunStart: (evaluations, target) =>
      safely("the run", async () => {
        runId = await startEvalRun(getDb(), {
          total: evaluations.length,
          target: target.kind,
        })
      }),
    onEvalComplete: (result) =>
      safely(`eval ${result.id}`, async () => {
        if (!runId) return
        await recordEvalResult(getDb(), runId, {
          evalId: result.id,
          verdict: result.verdict,
          attempt: result.attempt,
        })
      }),
    onRunComplete: () =>
      safely("the end of the run", async () => {
        if (runId) await finishEvalRun(getDb(), runId)
      }),
  }
}

/** On when the run has a database to write to; `EVE_EVALS_RECORD=0` turns it off. */
export const recordingOn = () =>
  Boolean(process.env.DATABASE_URL) && process.env.EVE_EVALS_RECORD !== "0"
