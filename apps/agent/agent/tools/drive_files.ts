import {
  DRIVE_MAX_BYTES,
  DRIVE_NAME_MAX_LENGTH,
  DriveInputError,
  getDb,
  getDrive,
  readDriveCopy,
  recordDriveChange,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { createFence } from "../lib/guards"
import { isSharedSpace, workspaceToolCaller } from "../lib/knowledge"
import { askFor } from "../lib/approval-policy"

const fenceFile = createFence({ label: "drive-file", maxChars: 60_000 })

/** Text Eve can read and write in the drive; other formats are listed but not opened. */
const TEXT = /^(text\/|application\/(json|xml|csv))/

// The workspace's drive (E3), through Eve's working copy: Eve lists the files, reads text files, and writes its changes
// to its copy only. A person saves them into the drive from the Files page, one save at a time. Only in a private chat.
export default defineDynamic(async (ctx) => {
  if (isSharedSpace(ctx)) return null
  const caller = await workspaceToolCaller(ctx, "drive_files")
  if (!caller) return null
  return defineTool({
    // It reads, and writes only Eve's working copy, which a person saves: the rule for reading decides.
    approval: askFor("read"),
    description:
      "Work with the workspace's shared drive through your working copy. `list` shows the files and which you changed; `read` opens a text file by name; `write` puts a new text file or a new version of one in your copy. Your changes go into the drive only when a person saves them on the Files page: tell them so.",
    inputSchema: z.discriminatedUnion("action", [
      z.object({ action: z.literal("list") }),
      z.object({
        action: z.literal("read"),
        name: z.string().min(1).max(DRIVE_NAME_MAX_LENGTH),
      }),
      z.object({
        action: z.literal("write"),
        name: z.string().min(1).max(DRIVE_NAME_MAX_LENGTH),
        content: z.string().max(DRIVE_MAX_BYTES),
        mimeType: z
          .enum(["text/plain", "text/markdown", "text/csv", "application/json"])
          .default("text/plain"),
      }),
    ]),
    async execute(input) {
      const db = getDb()
      if (input.action === "list") {
        const drive = await getDrive(db, caller.tenantId)
        return {
          action: "list" as const,
          files: drive.files.map((f) => ({
            name: f.name,
            kind: f.kind,
            size: f.size,
            state: f.state,
          })),
          unsaved: drive.unsaved,
        }
      }
      if (input.action === "read") {
        const file = await readDriveCopy(db, caller.tenantId, input.name)
        if (!file) return { action: "read" as const, found: false as const }
        if (!TEXT.test(file.mimeType))
          return {
            action: "read" as const,
            found: true as const,
            text: null,
            mimeType: file.mimeType,
          }
        return {
          action: "read" as const,
          found: true as const,
          text: new TextDecoder().decode(file.bytes),
          mimeType: file.mimeType,
        }
      }
      try {
        await recordDriveChange(db, caller.tenantId, {
          name: input.name,
          mimeType: input.mimeType,
          bytes: new TextEncoder().encode(input.content),
        })
        return {
          action: "write" as const,
          written: true,
          name: input.name,
          page: "/files",
        }
      } catch (error) {
        if (error instanceof DriveInputError)
          return {
            action: "write" as const,
            written: false,
            reason: `The file's ${error.code} is not valid.`,
          }
        throw error
      }
    },
    toModelOutput(output) {
      if (output.action === "read") {
        if (!output.found)
          return { type: "text", value: "No file in the drive has that name." }
        if (output.text === null)
          return {
            type: "text",
            value: `That file is ${output.mimeType}; you can only open text files.`,
          }
        return { type: "text", value: fenceFile(output.text) }
      }
      return { type: "json", value: output }
    },
  })
})
