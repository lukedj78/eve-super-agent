"use client"

import { useTranslations } from "next-intl"
import { useTransition } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"
import { signInForRun, stopAgentRun } from "@/lib/runs/actions"

import {
  RunDetailView,
  RunsView,
  type AgentRun,
  type RunEvent,
  type RunFilter,
  type RunStats,
} from "./e13-runs"

/** The runs list (E13) with its filter kept in the address and each run opening its own page. */
export function RunsScreen(props: {
  runs: AgentRun[]
  stats: RunStats
  filter: RunFilter
}) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <RunsView
      {...props}
      onFilterChange={(filter) =>
        router.replace(
          filter === "all" ? pathname : `${pathname}?filter=${filter}`
        )
      }
      onOpen={(id) => router.push(`/runs/${id}`)}
      onAskEve={() => router.push("/chat")}
    />
  )
}

/** One run (E13) with what the person who asked may do: stop it, or sign in where it waits through a handoff (D2). */
export function RunDetailScreen({
  id,
  run,
  events,
  canStop,
  canSignIn,
}: {
  id: string
  run: AgentRun
  events: RunEvent[]
  canStop: boolean
  canSignIn: boolean
}) {
  const t = useTranslations("Screens.E13")
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const site =
    events.find((event) => event.state === "waiting")?.detail ??
    run.sites[0] ??
    ""
  return (
    <RunDetailView
      run={run}
      events={events}
      canStop={canStop}
      canSignIn={canSignIn}
      pending={pending}
      onBack={() => router.push("/runs")}
      onStop={() =>
        startTransition(async () => {
          await stopAgentRun(id)
          router.refresh()
        })
      }
      onSignIn={() =>
        startTransition(async () => {
          const link = await signInForRun(id, {
            need: t("signInTitle", { site }),
            steps: [
              t("signInStepTake"),
              t("signInStepDo"),
              t("signInStepBack"),
            ],
          })
          if (link.ok) router.push(`/handoff/${link.token}`)
          else router.refresh()
        })
      }
    />
  )
}
