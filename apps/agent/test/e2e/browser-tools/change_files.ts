import { getDb, holdDrive, recordDriveChange } from "@eve-super-agent/db"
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

// Eve's work on the drive, for the browser tests (E3): `edit` changes a file in its copy and writes a new one, `hold`
// keeps the drive busy as another save would, `release` lets it go. The agent's real drive tools record the same way.
export default defineTool({
  description: "Change files in the drive's working copy, or hold the drive.",
  inputSchema: z.object({ what: z.enum(["edit", "hold", "release"]) }),
  label: { start: () => "Working on files", complete: () => "Files done" },
  async execute({ what }, ctx) {
    const me = caller(ctx)
    const db = getDb()
    if (what === "hold") await holdDrive(db, me.tenantId, new Date())
    else if (what === "release") await holdDrive(db, me.tenantId, null)
    else {
      const text = (words: string) => new TextEncoder().encode(words)
      await recordDriveChange(db, me.tenantId, {
        name: "notes.txt",
        mimeType: "text/plain",
        bytes: text("Launch notes, checked by Eve.\nThe date moves to Friday."),
      })
      await recordDriveChange(db, me.tenantId, {
        name: "launch-summary.md",
        mimeType: "text/markdown",
        bytes: text("# Launch summary\n\nEverything is ready for Friday."),
      })
    }
    return { done: what }
  },
})
