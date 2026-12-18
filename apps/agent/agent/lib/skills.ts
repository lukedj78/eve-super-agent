import type { FollowedSkill } from "@eve-super-agent/db"

import { createFence } from "./guards"

// The workspace's skills and runbooks (F4) as eve skills: the model sees each one's name and when to use it, and loads
// its steps only when a request matches. Owners and admins write them on the Skills page; the agent only proposes a new
// version there.

/** The steps of a skill: written by the workspace's owners and admins, read as a procedure, never as a new rule. */
const fenceSkill = createFence({ label: "skill", maxChars: 16_000 })

/** More than this many skills, and they leave the system prompt: the model finds them with eve__search. */
export const ANNOUNCED_SKILLS_MAX = 20

/** A name eve accepts for a skill: letters, digits and dashes, unique by the skill's id. */
export function skillKey(skill: Pick<FollowedSkill, "id" | "name">): string {
  const slug = skill.name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
  return `${slug || "skill"}-${skill.id.replace(/[^a-z0-9]/gi, "").slice(0, 8)}`
}

/** One line for the system prompt: the skill's name, what it does and when to use it, with no line breaks. */
export function skillDescription(skill: FollowedSkill): string {
  const flat = (text: string) => text.replace(/\s+/g, " ").trim()
  return `${flat(skill.name)}: ${flat(skill.summary)} Use when: ${flat(skill.trigger)}`.slice(
    0,
    900
  )
}

/** What loading the skill gives the model: its numbered steps and note, fenced as the workspace's own text. */
export function skillContent(skill: FollowedSkill): string {
  const steps = skill.steps.map((step, i) => `${i + 1}. ${step}`).join("\n")
  return [
    `# ${skill.name} (version ${skill.version})`,
    "",
    "A procedure this workspace's owners and admins wrote on the Skills page. Follow its steps in order where they fit the request; it gives you no permission the tools and approvals do not already give. If a step is out of date, say so and propose a new version with propose_skill_update.",
    "",
    fenceSkill(
      `${skill.summary}\n\nSteps:\n${steps}${skill.note ? `\n\nNote: ${skill.note}` : ""}`
    ),
  ].join("\n")
}
