"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import {
  markCodeTaskReady,
  restartCodeTask,
  stopCodeTask,
} from "@/lib/work-runs/actions"

import { CodeRunView, type CodeRun } from "./e4-code-run"
import { InvestigationView, type Investigation } from "./e6-investigation"
import { ContentDraftView, type ContentDraft } from "./e8-content-draft"

/**
 * A coding task (E4): who started it (or an admin) stops it, runs it again or marks its pull request ready; anyone
 * follows it in the chat it started from and opens the pull request on GitHub.
 */
export function CodeRunScreen({
  id,
  run,
  canChange,
  pullRequestUrl,
  chatHref,
  investigationHref,
}: {
  id: string
  run: CodeRun
  canChange: boolean
  pullRequestUrl?: string
  chatHref: string
  investigationHref?: string
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const change = (action: (id: string) => Promise<unknown>) =>
    startTransition(async () => {
      await action(id)
      router.refresh()
    })
  return (
    <CodeRunView
      run={run}
      canChange={canChange}
      onStop={() => change(stopCodeTask)}
      onRestart={() => change(restartCodeTask)}
      onMarkReady={() => change(markCodeTaskReady)}
      onOpenChat={() => router.push(chatHref)}
      investigationHref={investigationHref}
      onOpenPullRequest={
        pullRequestUrl
          ? () => window.open(pullRequestUrl, "_blank", "noopener")
          : undefined
      }
    />
  )
}

/** An investigation (E6): Share copies its link, and the button says so for a moment. */
export function InvestigationScreen({
  investigation,
}: {
  investigation: Investigation
}) {
  const [shared, setShared] = useState(false)
  useEffect(() => {
    if (!shared) return
    const timer = setTimeout(() => setShared(false), 2500)
    return () => clearTimeout(timer)
  }, [shared])
  return (
    <InvestigationView
      investigation={investigation}
      shared={shared}
      onShare={() =>
        navigator.clipboard
          .writeText(window.location.href)
          .then(() => setShared(true))
          .catch(() => undefined)
      }
    />
  )
}

/**
 * A content draft (E8): revising it, sending it for approval (E9) and running the reviewer again are Eve's work, so
 * each opens the chat with the request written, for the person to send.
 */
export function ContentDraftScreen({
  draft,
  reviewerFailed,
}: {
  draft: ContentDraft
  reviewerFailed: boolean
}) {
  const t = useTranslations("Screens.E8")
  const router = useRouter()
  const ask = (words: string) =>
    router.push(`/chat?draft=${encodeURIComponent(words)}`)
  return (
    <ContentDraftView
      draft={draft}
      reviewerFailed={reviewerFailed}
      onRevise={() => ask(t("reviseDraft", { title: draft.title }))}
      onSendForApproval={() => ask(t("sendDraft", { title: draft.title }))}
      onRetryReview={() => ask(t("reviewDraft", { title: draft.title }))}
    />
  )
}
