import type { SkillRecord, SkillVersionRecord } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type {
  SkillDetail,
  SkillVersion,
} from "@/components/screens/memory/f4-skills"
import { SkillsScreen } from "@/components/screens/memory/skills-screen"
import { pageTitle } from "@/lib/page-title"
import { getSkillsPage } from "@/lib/skills/data"

export const generateMetadata = pageTitle("Screens.F4", "title")

// F4: the workspace's skills, read on the server, the open one named in the address (?skill=, the first by name
// otherwise). Owners and admins write new versions, review Eve's and roll back; members read.
export default async function SkillsPage({
  searchParams,
}: {
  searchParams: Promise<{ skill?: string }>
}) {
  const { skill: requested } = await searchParams
  const [t, f4, format, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.F4"),
    getFormatter(),
    getSkillsPage(requested),
  ])
  const year = new Date().getFullYear()
  const day = (date: Date) =>
    format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === year ? {} : { year: "numeric" }),
    })
  const version = (record: SkillVersionRecord): SkillVersion => ({
    version: record.version,
    date: day(record.createdAt),
    author:
      record.author?.kind === "agent"
        ? { name: f4("eve"), agent: true }
        : { name: record.author?.name ?? f4("former") },
    note: record.note,
  })
  const detail = (record: SkillRecord): SkillDetail => ({
    id: record.id,
    name: record.name,
    summary: record.current.summary,
    trigger: record.current.trigger,
    steps: record.current.steps,
    current: record.currentVersion,
    versions: record.versions.map(version),
    proposal: record.proposal
      ? { version: record.proposal.version, note: record.proposal.note }
      : undefined,
  })
  const selected = page.selected
  return (
    <AppPage
      crumbs={[{ label: t("groups.knowledge") }, { label: f4("title") }]}
    >
      <SkillsScreen
        skills={page.skills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          version: skill.currentVersion,
          uses: skill.uses,
          // A proposal is for owners and admins to review: members see the skill as it is.
          status: skill.proposed && page.canEdit ? "review" : skill.status,
        }))}
        selected={selected ? detail(selected) : undefined}
        active={selected?.status === "active"}
        proposal={
          selected?.proposal
            ? {
                trigger: selected.proposal.trigger,
                steps: selected.proposal.steps,
              }
            : null
        }
        readOnly={!page.canEdit}
      />
    </AppPage>
  )
}
