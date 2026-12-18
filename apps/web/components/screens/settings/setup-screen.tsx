"use client"

import { useEffect } from "react"

import { useRouter } from "@/i18n/navigation"

import { SetupView, type SetupFacts, type SetupStep } from "./g5-setup"

const AGAIN_EVERY = 60_000

/**
 * Setup (G5) in the app: the checks run on the server each time the page loads, again every minute by themselves and
 * on Check again. GitHub and Slack are fixed in Integrations; the first task opens a new chat with the text in the
 * field, sent only when the person sends it.
 */
export function SetupScreen({
  steps,
  facts,
  suggestion,
}: {
  steps: SetupStep[]
  facts: SetupFacts
  suggestion: string
}) {
  const router = useRouter()
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), AGAIN_EVERY)
    return () => window.clearInterval(timer)
  }, [router])
  const toIntegrations = () => router.push("/settings/integrations")
  return (
    <SetupView
      steps={steps}
      facts={facts}
      suggestion={suggestion}
      onCheckAgain={() => router.refresh()}
      onFix={toIntegrations}
      onHelp={toIntegrations}
      onRunFirstTask={(task) =>
        router.push(`/chat?draft=${encodeURIComponent(task)}`)
      }
    />
  )
}
