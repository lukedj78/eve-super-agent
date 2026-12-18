import {
  getDb,
  recordCodeRun,
  recordContentDraft,
  recordInvestigation,
} from "@eve-super-agent/db"
import { defineTool, type ToolContext } from "eve/tools"
import { z } from "zod"

// The tools are copied into the built agent's tools/ (apps/agent/test/e2e/stack.ts), so the caller is read here, as
// agent/lib/tenant.ts reads it: only from route auth, never from the model.
function caller(ctx: ToolContext) {
  const current = ctx.session.auth.current
  const tenantId = current?.attributes.tenantId
  if (current?.principalType !== "user" || typeof tenantId !== "string")
    throw new Error("An authenticated workspace member is required.")
  return { tenantId, userId: current.principalId }
}

// Records the work Eve does from a chat, for the browser tests (E4, E6, E8): a coding task with its diff and a draft
// pull request, an investigation where one source did not answer, and a draft the reviewer asks to revise. The agent
// records its work the same way (a separate step). The ids come back, so a test opens each page.
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000)

export default defineTool({
  description: "Record example work Eve did from a chat.",
  inputSchema: z.object({}),
  label: { start: () => "Recording work", complete: () => "Work recorded" },
  async execute(_input, ctx) {
    const { tenantId, userId } = caller(ctx)
    const db = getDb()
    const code = await recordCodeRun(db, tenantId, {
      startedBy: userId,
      title: "Round prices in cents at checkout",
      repo: "acme/web",
      branch: "eve/round-prices-in-cents",
      model: "Claude Sonnet",
      status: "running",
      startedAt: ago(6),
      steps: [
        { title: "Read the issue and the checkout code", detail: "4 files", status: "done" },
        { title: "Edited src/pricing/round.ts", detail: "+2 −1", status: "done" },
        { title: "Ran the unit tests", detail: "42 passed", status: "done" },
        { title: "Waiting for the build", status: "running" },
      ],
      files: [
        {
          path: "src/pricing/round.ts",
          added: 2,
          removed: 1,
          lines: [
            { kind: "context", text: "export function roundPrice(cents: number) {", old: 1, new: 1 },
            { kind: "removed", text: "  return Math.round(cents / 100) * 100", old: 2 },
            { kind: "added", text: "  // Keep the cents: round once, at the end.", new: 2 },
            { kind: "added", text: "  return Math.round(cents)", new: 3 },
            { kind: "context", text: "}", old: 3, new: 4 },
          ],
        },
      ],
      pullRequest: { number: 483, title: "Round prices in cents", state: "draft" },
      checks: [
        { name: "Lint", detail: "No problems", state: "passed" },
        { name: "Unit tests", detail: "42 of 42 passed", state: "passed" },
        { name: "Build", detail: "Started 1 min ago", state: "running" },
      ],
    })
    const investigation = await recordInvestigation(db, tenantId, {
      askedBy: userId,
      question: "Why did signups drop on December 9?",
      place: "slack",
      status: "done",
      askedAt: ago(4),
      conclusion: {
        text: "The mail provider bounced verification emails from Dec 9 to Dec 11, so new accounts could not confirm.",
        confidence: "high",
        next: "Resend the 312 verification emails that bounced.",
      },
      evidence: [
        { source: "Sign-up service logs", kind: "logs", finding: "312 bounced verification emails, Dec 9 to 11", at: ago(3).toISOString(), state: "supports" },
        { source: "Deploy history", kind: "deploys", finding: "No change to the sign-up flow since Dec 2", at: ago(2).toISOString(), state: "rules-out" },
        { source: "Product analytics", kind: "analytics", finding: "Did not answer within 60 s", at: ago(2).toISOString(), state: "no-answer" },
      ],
      steps: [
        { title: "Read the sign-up logs", detail: "Dec 8 to 12", status: "done" },
        { title: "Checked the deploys", status: "done" },
        { title: "Asked product analytics", detail: "No answer", status: "error" },
      ],
    })
    const draft = await recordContentDraft(db, tenantId, {
      createdBy: userId,
      title: "Introducing Acme Studio 2.0",
      kind: "Blog post",
      style: "Announcement",
      version: 3,
      editedAt: ago(10),
      body: [
        { kind: "paragraph", text: "Today we are releasing Acme Studio 2.0: a faster editor, shared libraries and a simpler pricing plan." },
        { kind: "heading", text: "Twice as fast, from the first click" },
        { kind: "paragraph", text: "The editor opens large files in under a second, the best in the industry." },
      ],
      verdict: {
        outcome: "revise",
        summary: "One claim needs a source before this goes out.",
        findings: [
          { rule: "Claims need a source", quote: "the best in the industry", fix: "Name the benchmark, or drop the claim.", severity: "high" },
        ],
        passed: ["Headline under 60 characters", "No jargon"],
      },
    })
    return { code, investigation, draft }
  },
})
