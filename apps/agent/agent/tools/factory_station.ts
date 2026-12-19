import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { codeCaller } from "../lib/code-runs"

// A station of a factory run (E5) as Eve works on it: the steps of the station at work, then its end. The run's page
// shows them as they come. A run a person stopped, or one waiting for an answer, takes no more steps.
export default defineDynamic(async (ctx) => {
  const caller = await codeCaller(ctx, "factory_station")
  if (!caller) return null
  return defineTool({
    approval: askFor("read"),
    description:
      "Report a factory run's station at work: its steps so far, then its end (done with a one-line result, asking with a question only a person can answer, failed with the reason). Done hands the run to the next station; pass the pull request after the implementer.",
    inputSchema: z.object({
      runId: z.string().max(64),
      station: z.enum([
        "classifier",
        "researcher",
        "analyst",
        "implementer",
        "reviewer",
      ]),
      state: z.enum(["done", "asking", "failed"]).optional(),
      result: z.string().max(300).optional(),
      question: z.string().max(1000).optional(),
      failure: z.string().max(300).optional(),
      steps: z
        .array(
          z.object({
            title: z.string().min(1).max(160),
            detail: z.string().max(300).optional(),
            status: z.enum(["done", "running", "error", "pending"]),
          })
        )
        .max(40)
        .optional(),
      pullRequest: z
        .object({
          number: z.number().int().positive(),
          title: z.string().min(1).max(200),
          files: z.number().int().min(0),
          added: z.number().int().min(0),
          removed: z.number().int().min(0),
        })
        .optional(),
    }),
    async execute({ runId, pullRequest, ...change }) {
      const { getDb, getFactoryRun, moveFactoryStation } =
        await import("@eve-super-agent/db")
      const db = getDb()
      const run = await getFactoryRun(db, caller.tenantId, runId)
      if (!run) return { ok: false as const, error: "There is no such run." }
      if (change.state === "asking" && !change.question?.trim())
        return {
          ok: false as const,
          error: "Asking needs the question for the person.",
        }
      const moved = await moveFactoryStation(db, caller.tenantId, run.id, {
        ...change,
        ...(pullRequest && run.repo
          ? { pullRequest: { ...pullRequest, repo: run.repo } }
          : {}),
      })
      if (!moved)
        return {
          ok: false as const,
          error:
            run.status === "running"
              ? `The ${change.station} is not the station at work.`
              : "A person stopped this run, or it waits for an answer on its page: take no more steps on it.",
        }
      return {
        ok: true as const,
        status: moved.status,
        station:
          moved.stations.find((item) => item.state === "running")?.key ?? null,
        page: `/factory/${moved.id}`,
      }
    },
  })
})
