import { followedSkills, getDb } from "@eve-super-agent/db"
import { defineDynamic, defineSkill } from "eve/skills"

import {
  ANNOUNCED_SKILLS_MAX,
  skillContent,
  skillDescription,
  skillKey,
} from "../lib/skills"
import { tenantCaller } from "../lib/tenant"

// The caller's workspace's active skills, at their current published version, read once per turn. Nothing for a caller
// without a workspace: one workspace's procedures never reach another's chat.
export default defineDynamic(async (ctx) => {
  const caller = tenantCaller(ctx)
  if (!caller || !process.env.DATABASE_URL) return null
  const skills = await ctx.memo(
    ["skills", caller.tenantId, ctx.turn?.id ?? null],
    () => followedSkills(getDb(), caller.tenantId)
  )
  if (skills.length === 0) return null
  const deferred = skills.length > ANNOUNCED_SKILLS_MAX
  return Object.fromEntries(
    skills.map((skill) => [
      skillKey(skill),
      defineSkill({
        description: skillDescription(skill),
        content: skillContent(skill),
        deferred,
      }),
    ])
  )
})
