"use client"

import { useEffect, useState } from "react"

import { useRouter } from "@/i18n/navigation"
import type { EvalsPage } from "@/lib/evals/data"

import { EvalsView, RunEvalsDialog } from "./h11-evals"

/**
 * Evals (H11): Run evals shows how to start a run from the command line; while one is under way the page reads it
 * again every few seconds, so its progress moves and the results land when it finishes.
 */
export function EvalsScreen(page: EvalsPage) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const running = Boolean(page.running)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => router.refresh(), 5000)
    return () => clearInterval(timer)
  }, [running, router])
  return (
    <>
      <EvalsView {...page} onRun={() => setOpen(true)} />
      <RunEvalsDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
