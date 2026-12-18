"use client"

import { useState, useTransition } from "react"

import type { ActionResult } from "@/lib/settings/actions"
import {
  addTeamFact,
  deleteTeamFact,
  editTeamFact,
  keepSuggestion,
} from "@/lib/memory/actions"

import {
  TeamMemoryDialog,
  TeamMemoryView,
  type MemorySuggestion,
  type TeamMemory,
  type TeamMemoryFilter,
} from "./f2-team-memory"

/** Team memory (F2) with its writes: owners and admins change it, members read it. */
export function TeamMemoryScreen({
  memories,
  suggestions,
  readOnly,
}: {
  memories: TeamMemory[]
  suggestions: MemorySuggestion[]
  readOnly: boolean
}) {
  const [filter, setFilter] = useState<TeamMemoryFilter>("all")
  const [dialog, setDialog] = useState<TeamMemory | "new" | null>(null)
  const [deletingId, setDeletingId] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  const shown = memories.filter((memory) =>
    filter === "all"
      ? true
      : filter === "workspace"
        ? memory.scope.kind === "workspace"
        : memory.scope.kind === "channel"
  )

  return (
    <>
      <TeamMemoryView
        memories={shown}
        total={memories.length}
        suggestions={suggestions}
        filter={filter}
        deletingId={deletingId}
        failure={failure}
        readOnly={readOnly}
        onFilterChange={setFilter}
        onAdd={() => setDialog("new")}
        onEdit={(id) =>
          setDialog(memories.find((memory) => memory.id === id) ?? null)
        }
        onDelete={setDeletingId}
        onCancelDelete={() => setDeletingId(undefined)}
        onConfirmDelete={(id) => {
          setDeletingId(undefined)
          run(() => deleteTeamFact(id))
        }}
        onKeep={(id) => run(() => keepSuggestion(id))}
        onDiscard={(id) => run(() => deleteTeamFact(id))}
      />
      {!readOnly && (
        <TeamMemoryDialog
          memory={dialog}
          onClose={() => setDialog(null)}
          onSave={(draft) =>
            dialog === "new" || dialog === null
              ? addTeamFact(draft)
              : editTeamFact(dialog.id, draft)
          }
        />
      )}
    </>
  )
}
