"use client"

import { useOptimistic, useState, useTransition } from "react"

import { saveContext, saveContextUses } from "@/lib/context/actions"

import {
  AgentContextView,
  type AgentContext,
  type AgentContextFailure,
  type ContextUses,
} from "./g3-agent-context"

/** Agent context (G3) with its writes: Save for the form, the switches at once. */
export function AgentContextScreen({
  context,
  uses,
  firstVisit,
}: {
  context: AgentContext
  uses: ContextUses
  firstVisit: boolean
}) {
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const [failure, setFailure] = useState<AgentContextFailure | null>(null)
  const [saving, startSave] = useTransition()
  const [, startUses] = useTransition()
  const [shownUses, setUses] = useOptimistic(uses)
  return (
    <AgentContextView
      context={context}
      uses={shownUses}
      firstVisit={firstVisit}
      saved={saved && !dirty}
      dirty={dirty}
      saving={saving}
      failure={failure}
      onEdit={() => {
        setDirty(true)
        setSaved(false)
      }}
      onSave={(next) =>
        startSave(async () => {
          setFailure(null)
          const result = await saveContext(next)
          if (result.ok) {
            setDirty(false)
            setSaved(true)
          } else setFailure({ field: result.field, error: result.error })
        })
      }
      onUsesChange={(next) =>
        startUses(async () => {
          setUses(next)
          const result = await saveContextUses(next)
          if (!result.ok) setFailure({ error: result.error })
        })
      }
    />
  )
}
