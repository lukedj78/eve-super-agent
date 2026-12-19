import "server-only"

import {
  getCodeRun,
  getContentDraft,
  getDb,
  getInvestigation,
  isChatChannel,
  listInvestigationCodeRuns,
  wordCount,
} from "@eve-super-agent/db"
import { getFormatter, getTranslations } from "next-intl/server"

import type { CodeRun } from "@/components/screens/workruns/e4-code-run"
import type { Investigation } from "@/components/screens/workruns/e6-investigation"
import type { ContentDraft } from "@/components/screens/workruns/e8-content-draft"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// The work Eve does from a chat as its pages show it (E4, E6, E8). Every member of the workspace reads them; the person
// who started a coding task, or an admin, changes it (see actions.ts).

async function tenant() {
  const caller = await getSessionTenant()
  if (!caller) throw new Error("Not signed in")
  return caller
}

export type CodeRunPage = {
  run: CodeRun
  /** The reader started it, or is an admin: they may stop it, restart it or mark its pull request ready. */
  canChange: boolean
  pullRequestUrl?: string
  /** The chat it was started from. */
  chatHref: string
  /** The investigation it was started from (C-4). */
  investigationHref?: string
}

export async function getCodeRunPage(id: string): Promise<CodeRunPage | null> {
  const caller = await tenant()
  const [record, format, t] = await Promise.all([
    getCodeRun(getDb(), caller.organizationId, id),
    getFormatter(),
    getTranslations("Screens.E4"),
  ])
  if (!record) return null
  const investigation = record.investigationId
    ? await getInvestigation(
        getDb(),
        caller.organizationId,
        record.investigationId
      )
    : null
  return {
    run: {
      title: record.title,
      repo: record.repo,
      branch: record.branch,
      model: record.model,
      startedBy: record.startedByName || t("someone"),
      started: format.relativeTime(record.startedAt, new Date()),
      status: record.status,
      steps: record.steps,
      files: record.files,
      pullRequest: record.pullRequest ?? undefined,
      checks: record.checks,
      failure:
        record.failureCode === "stopped"
          ? t("stopped")
          : (record.failure ?? undefined),
      investigation: investigation?.question,
    },
    canChange: isManager(caller) || record.startedBy === caller.userId,
    pullRequestUrl: record.pullRequest
      ? `https://github.com/${record.repo}/pull/${record.pullRequest.number}`
      : undefined,
    chatHref: record.sessionId ? `/s/${record.sessionId}` : "/chat",
    investigationHref: investigation
      ? `/investigate/${investigation.id}`
      : undefined,
  }
}

export async function getInvestigationPage(
  id: string
): Promise<Investigation | null> {
  const caller = await tenant()
  const [record, format, t, channels, fixes] = await Promise.all([
    getInvestigation(getDb(), caller.organizationId, id),
    getFormatter(),
    getTranslations("Screens.E6"),
    getTranslations("Screens.B17.channel"),
    listInvestigationCodeRuns(getDb(), caller.organizationId, id),
  ])
  if (!record) return null
  const now = new Date()
  const answered = record.evidence.filter(
    (item) => item.state !== "no-answer"
  ).length
  return {
    question: record.question,
    askedBy: record.askedByName || t("someone"),
    place: isChatChannel(record.place) ? channels(record.place) : record.place,
    asked: format.relativeTime(record.askedAt, now),
    status: record.status,
    conclusion: record.conclusion ?? undefined,
    evidence: record.evidence.map((item) => ({
      source: item.source,
      kind: item.kind,
      finding: item.finding,
      when: t(item.state === "no-answer" ? "triedAt" : "checkedAt", {
        when: format.relativeTime(new Date(item.at), now),
      }),
      state: item.state,
    })),
    steps: record.steps,
    checked:
      record.status === "running" && record.planned
        ? { done: answered, total: Math.max(record.planned, answered) }
        : undefined,
    fixes: fixes.map((run) => ({
      id: run.id,
      title: run.title,
      repo: run.repo,
      status: run.status,
      pullRequest: run.pullRequest
        ? { number: run.pullRequest.number, state: run.pullRequest.state }
        : undefined,
    })),
  }
}

export async function getContentDraftPage(id: string): Promise<{
  draft: ContentDraft
  reviewerFailed: boolean
} | null> {
  const caller = await tenant()
  const [record, format] = await Promise.all([
    getContentDraft(getDb(), caller.organizationId, id),
    getFormatter(),
  ])
  if (!record) return null
  return {
    draft: {
      title: record.title,
      kind: record.kind,
      style: record.style,
      version: record.version,
      words: wordCount(record.body),
      edited: format.relativeTime(record.editedAt, new Date()),
      body: record.body,
      verdict: record.verdict ?? undefined,
    },
    reviewerFailed: record.reviewFailed,
  }
}
