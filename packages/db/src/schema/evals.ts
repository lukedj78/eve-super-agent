import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core"

/**
 * One `eve eval` run of the deployment's agent (H11), recorded by the run's own reporter from the command line. Evals
 * test the agent, not a workspace's data, so a run belongs to the deployment: owners and admins of any workspace read
 * the same results. Nothing here is started from the web: a run calls models, which costs money.
 */
export const evalRun = pgTable("eval_run", {
  id: text("id").primaryKey(),
  /** Where the evals ran: a local agent, a preview or production URL (its kind only, never the address). */
  target: text("target").notNull(),
  total: integer("total").notNull(),
  status: text("status", { enum: ["running", "finished"] })
    .notNull()
    .default("running"),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
})

/** One eval's outcome in a run, under the module it tests. */
export const evalResult = pgTable(
  "eval_result",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => evalRun.id, { onDelete: "cascade" }),
    evalId: text("eval_id").notNull(),
    module: text("module").notNull(),
    attempt: integer("attempt").notNull().default(1),
    verdict: text("verdict", {
      enum: ["passed", "failed", "scored", "skipped"],
    }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("eval_result_run_idx").on(table.runId)]
)
