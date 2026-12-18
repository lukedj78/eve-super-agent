import "server-only"

import { getDb, listRepoNotes, listRepositories } from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { Repo, RepoNote } from "@/components/screens/memory/f9-repo-memory"
import { personTimeZone } from "@/lib/schedules/data"
import { getSessionTenant } from "@/lib/session"

// Repository memory (F9) as the page shows it: the workspace's repositories and the notes of the one chosen (the
// first when none is, or when the one asked for is not the workspace's), with dates as they read. Everyone in the
// workspace reads it; owners and admins write.

export type RepoMemoryPage = {
  repos: Repo[]
  repoId: string
  notes: RepoNote[]
  readOnly: boolean
}

export async function getRepoMemoryPage(
  wanted?: string
): Promise<RepoMemoryPage> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const readOnly = tenant.role !== "owner" && tenant.role !== "admin"
  const repos = await listRepositories(db, tenant.organizationId)
  const repo = repos.find((item) => item.id === wanted) ?? repos[0]
  if (!repo) return { repos, repoId: "", notes: [], readOnly }
  const [records, timeZone, format, t] = await Promise.all([
    listRepoNotes(db, tenant.organizationId, repo.id),
    personTimeZone(tenant.userId),
    getFormatter(),
    getTranslations("Screens.F9"),
  ])
  const year = new Date().getFullYear()
  const day = (date: Date) =>
    format.dateTime(date, {
      timeZone,
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === year ? {} : { year: "numeric" }),
    })
  return {
    repos,
    repoId: repo.id,
    readOnly,
    notes: (records ?? []).map((record) => ({
      id: record.id,
      kind: record.kind,
      text: record.text,
      learned: day(record.createdAt),
      from: record.source,
      author:
        record.author.kind === "agent"
          ? { name: t("eve"), agent: true }
          : { name: record.author.name ?? t("former") },
    })),
  }
}
