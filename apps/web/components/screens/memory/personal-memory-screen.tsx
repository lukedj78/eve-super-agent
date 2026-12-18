"use client"

import { useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"
import {
  editMemory,
  forgetMemory,
  readImport,
  saveImport,
  saveMemoryPreferences,
} from "@/lib/memory/actions"

import {
  PersonalMemoryView,
  type Memory,
  type MemorySettings,
} from "./f1-personal-memory"
import {
  ImportMemoryDialog,
  type FoundMemory,
  type ImportStep,
} from "./f3-import-memory"

/**
 * Personal memory (F1) with its writes, and the import (F3) over it. `importing`: the page was opened at
 * /settings/memory/import, so the dialog starts open and closing it goes back to /settings/memory.
 */
export function PersonalMemoryScreen({
  memories,
  settings: saved,
  importing = false,
}: {
  memories: Memory[]
  settings: MemorySettings
  importing?: boolean
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [settings, setSettings] = useState(saved)
  const [editingId, setEditingId] = useState<string>()
  const [deletingId, setDeletingId] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [importOpen, setImportOpen] = useState(importing)

  const run = (action: () => Promise<ActionResult>, done?: () => void) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) return setFailure(result.error)
      done?.()
    })
  }

  const needle = query.trim().toLowerCase()
  const shown = needle
    ? memories.filter((memory) => memory.text.toLowerCase().includes(needle))
    : memories

  return (
    <>
      <PersonalMemoryView
        memories={shown}
        total={memories.length}
        settings={settings}
        query={query}
        failure={failure}
        editingId={editingId}
        deletingId={deletingId}
        onQueryChange={setQuery}
        onClearQuery={() => setQuery("")}
        onSettingsChange={(next) => {
          const before = settings
          setSettings(next)
          run(async () => {
            const result = await saveMemoryPreferences(next)
            if (!result.ok) setSettings(before)
            return result
          })
        }}
        onImport={() => setImportOpen(true)}
        onEdit={(id) => {
          setFailure(null)
          setEditingId(id)
        }}
        onCancelEdit={() => setEditingId(undefined)}
        onSave={(id, text) =>
          run(
            () => editMemory(id, text),
            () => setEditingId(undefined)
          )
        }
        onDelete={setDeletingId}
        onCancelDelete={() => setDeletingId(undefined)}
        onConfirmDelete={(id) => {
          setDeletingId(undefined)
          run(() => forgetMemory(id))
        }}
      />
      {importOpen && (
        <ImportFlow
          onClose={() => {
            setImportOpen(false)
            if (importing) router.replace("/settings/memory")
          }}
        />
      )}
    </>
  )
}

/** F3: paste, read (on the server, without a model), pick, save. Mounted only while open, so each import starts empty. */
function ImportFlow({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<ImportStep>("paste")
  const [text, setText] = useState("")
  const [found, setFound] = useState<FoundMemory[]>([])
  const [unread, setUnread] = useState<number[]>([])
  const [savedCount, setSavedCount] = useState(0)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const [, startReading] = useTransition()

  const read = () => {
    if (!text.trim()) return setFailure("nothing")
    setFailure(null)
    setStep("reading")
    startReading(async () => {
      const answer = await readImport(text)
      if (!answer.ok) {
        setStep("paste")
        return setFailure(answer.error)
      }
      if (answer.facts.length === 0) {
        setStep("paste")
        return setFailure("nothing")
      }
      setFound(answer.facts.map((fact) => ({ ...fact, checked: !fact.known })))
      setUnread(answer.unread)
      setStep("review")
    })
  }

  const save = () => {
    if (saving) return
    const chosen = found.filter((fact) => fact.checked)
    setFailure(null)
    startSaving(async () => {
      const result = await saveImport(
        chosen.map(({ text, category }) => ({ text, category }))
      )
      if (!result.ok) return setFailure(result.error)
      setSavedCount(chosen.length)
      setStep("saved")
    })
  }

  return (
    <ImportMemoryDialog
      step={step}
      text={text}
      found={found}
      unreadLines={unread}
      savedCount={savedCount}
      failure={failure}
      onOpenChange={(open) => !open && onClose()}
      onTextChange={(next) => {
        setText(next)
        setFailure(null)
      }}
      onRead={read}
      onToggle={(id, checked) =>
        setFound((facts) =>
          facts.map((fact) => (fact.id === id ? { ...fact, checked } : fact))
        )
      }
      onSave={save}
      onDone={onClose}
    />
  )
}
