"use client"

import { useState, useTransition } from "react"
import { useRouter } from "@/i18n/navigation"

import { forgetWork } from "@/lib/workstreams/actions"

import {
  WorkstreamsView,
  type Workstream,
  type WorkstreamFilter,
} from "./f11-workstreams"

/** Ongoing work (F11) with its filter, the way back to the chats, and Forget after a yes. */
export function WorkstreamsScreen({
  workstreams,
  latestChat,
}: {
  workstreams: Workstream[]
  latestChat: Record<string, string>
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<WorkstreamFilter>("open")
  const [forgettingId, setForgettingId] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const shown =
    filter === "all"
      ? workstreams
      : workstreams.filter((work) => work.status !== "done")
  return (
    <WorkstreamsView
      workstreams={shown}
      total={workstreams.length}
      filter={filter}
      failure={failure}
      forgetting={workstreams.find((work) => work.id === forgettingId)}
      onFilterChange={setFilter}
      onOpen={(id) => latestChat[id] && router.push(`/chat/${latestChat[id]}`)}
      onStart={() => router.push("/chat")}
      onForget={setForgettingId}
      onCancelForget={() => setForgettingId(undefined)}
      onConfirmForget={(id) => {
        setForgettingId(undefined)
        setFailure(null)
        startTransition(async () => {
          const result = await forgetWork(id)
          if (!result.ok) setFailure(result.error)
        })
      }}
    />
  )
}
