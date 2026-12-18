import {
  editSkill,
  followedSkills,
  getDb,
  SKILL_STEP_MAX_LENGTH,
  SKILL_STEPS_MAX,
  SKILL_TEXT_MAX_LENGTH,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

import { workspaceToolCaller } from "../lib/knowledge"
import { skillKey } from "../lib/skills"

// The agent never changes a skill: it proposes a new version, which waits on the Skills page (F4) for an owner or admin
// to keep or turn down. The person in the chat says yes first, because the proposal leaves their chat for the reviewers.
export default defineDynamic(async (ctx) => {
  const caller = await workspaceToolCaller(ctx, "propose_skill_update")
  if (!caller) return null
  return defineTool({
    description:
      "Propose a new version of one of this workspace's skills, when a step is out of date or missing. Send the whole new version. It waits for an owner or admin to keep it.",
    inputSchema: z.object({
      skill: z
        .string()
        .min(1)
        .max(120)
        .describe("The skill's name, or the name you loaded it by."),
      summary: z.string().min(1).max(SKILL_TEXT_MAX_LENGTH),
      trigger: z
        .string()
        .min(1)
        .max(SKILL_TEXT_MAX_LENGTH)
        .describe("When to use it."),
      steps: z
        .array(z.string().min(1).max(SKILL_STEP_MAX_LENGTH))
        .min(1)
        .max(SKILL_STEPS_MAX),
      note: z
        .string()
        .min(1)
        .max(SKILL_TEXT_MAX_LENGTH)
        .describe("What changed and why, for the reviewers."),
    }),
    approval: {
      request: always(),
      prompt: ({ input }) =>
        `Propose a new version of “${input.skill}” to the workspace admins?`,
    },
    async execute({ skill, ...version }) {
      const db = getDb()
      const wanted = skill.trim().toLowerCase()
      const found = (await followedSkills(db, caller.tenantId)).find(
        (s) => s.name.toLowerCase() === wanted || skillKey(s) === wanted
      )
      if (!found)
        return { proposed: false, reason: "This workspace has no such skill." }
      const saved = await editSkill(
        db,
        caller.tenantId,
        found.id,
        { agent: true },
        version
      )
      return saved
        ? { proposed: true, skill: found.name, review: "/knowledge/skills" }
        : { proposed: false, reason: "This workspace has no such skill." }
    },
  })
})
