"use client"

import { useOptimistic, useState, useTransition } from "react"

import { toggleModule } from "@/lib/admin/actions"

import { CapabilitiesView, type Module } from "./h2-capabilities"

/** Capabilities (H2) with its writes: the switch moves at once, and the page settles on what the server saved. */
export function CapabilitiesScreen({
  modules,
  workspace,
  readOnly,
}: {
  modules: Module[]
  workspace: string
  readOnly: boolean
}) {
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, flip] = useOptimistic(
    modules,
    (current, change: { id: Module["id"]; on: boolean }) =>
      current.map((module) =>
        module.id === change.id
          ? { ...module, state: change.on ? ("on" as const) : ("off" as const) }
          : module
      )
  )
  return (
    <CapabilitiesView
      modules={shown}
      workspace={workspace}
      readOnly={readOnly}
      failure={failure}
      onToggle={(id, on) => {
        setFailure(null)
        startTransition(async () => {
          flip({ id, on })
          const result = await toggleModule(id, on)
          if (!result.ok) setFailure(result.error)
        })
      }}
    />
  )
}
