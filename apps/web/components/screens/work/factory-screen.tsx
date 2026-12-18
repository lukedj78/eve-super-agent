"use client"

import { useTransition } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"
import {
  answerStation,
  onboardFactoryRepo,
  replyInThread,
  restartStation,
  stopRunOfFactory,
} from "@/lib/factory/actions"

import { FactoryRunView, type FactoryRun } from "../workruns/e5-factory-run"
import {
  FactoryView,
  type FactoryPullRequest,
  type FactoryRepo,
  type FactoryWeek,
} from "./e15-factory"
import {
  BoardView,
  type BoardFilter,
  type BoardThread,
  type ThreadMessage,
} from "./e16-board"

/** The factory (E15): the week, the pull requests and the repos, with a new repo onboarded on the server. */
export function FactoryScreen(props: {
  week: FactoryWeek
  pullRequests: FactoryPullRequest[]
  counts: { open: number; merged: number; closed: number }
  repos: FactoryRepo[]
  onboarding?: string
  canOnboard: boolean
}) {
  const router = useRouter()
  return (
    <FactoryView
      {...props}
      onOpenBoard={() => router.push("/board")}
      onOnboard={async (repo) => {
        const result = await onboardFactoryRepo(repo)
        if (result.ok) router.refresh()
        return result
      }}
    />
  )
}

/**
 * The board (E16): the filter and the open thread kept in the address, so a thread has its own link and, on a phone,
 * its own page; a reply is written on the server.
 */
export function BoardScreen({
  threads,
  messages,
  filter,
  selectedId,
}: {
  threads: BoardThread[]
  messages: Record<string, ThreadMessage[]>
  filter: BoardFilter
  selectedId?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const shown =
    filter === "all"
      ? threads
      : threads.filter((thread) => thread.source === filter)
  const selected = shown.find((thread) => thread.id === selectedId) ?? shown[0]
  const go = (next: { filter?: BoardFilter; thread?: string }) => {
    const query = new URLSearchParams()
    if (next.filter && next.filter !== "all") query.set("source", next.filter)
    if (next.thread) query.set("thread", next.thread)
    const search = query.toString()
    router.replace(search ? `${pathname}?${search}` : pathname, {
      scroll: false,
    })
  }
  return (
    <BoardView
      threads={shown}
      selectedId={selected?.id}
      messages={selected ? (messages[selected.id] ?? []) : []}
      filter={filter}
      focused={Boolean(selectedId && selected?.id === selectedId)}
      onFilterChange={(next) => go({ filter: next })}
      onSelect={(id) => go({ filter, thread: id })}
      onBack={() => go({ filter })}
      onOpenFactory={() => router.push("/factory")}
      onReply={async (text) => {
        if (!selected) return { ok: false, error: "gone" }
        const result = await replyInThread(selected.id, text)
        if (result.ok) router.refresh()
        return result
      }}
    />
  )
}

/** One run of the factory (E5): stop it, answer a station's question, restart the station that failed. */
export function FactoryRunScreen({
  id,
  run,
  pullRequestUrl,
}: {
  id: string
  run: FactoryRun
  pullRequestUrl?: string
}) {
  const router = useRouter()
  const [busy, startTransition] = useTransition()
  const change = (action: (id: string) => Promise<unknown>) =>
    startTransition(async () => {
      await action(id)
      router.refresh()
    })
  return (
    <FactoryRunView
      run={run}
      busy={busy}
      onStop={() => change(stopRunOfFactory)}
      onRestartStation={() => change(restartStation)}
      onAnswer={async (answer) => {
        const result = await answerStation(id, answer)
        if (result.ok) router.refresh()
        return result
      }}
      onOpenPullRequest={
        pullRequestUrl
          ? () => window.open(pullRequestUrl, "_blank", "noopener")
          : undefined
      }
    />
  )
}
