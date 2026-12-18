"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import {
  addKnowledgeSource,
  editKnowledgeSource,
  removeKnowledgeSource,
  retryKnowledgeSource,
} from "@/lib/sources/actions"
import type { SourcesPage } from "@/lib/sources/data"

import { AddSourceDialog, SourceDialog, SourcesView } from "./f6-sources"
import { ConfirmDialog } from "./memory-parts"

/**
 * Sources (F6) with its writes: Add source opens a dialog, a row opens the source to rename, change who sees it,
 * pause or remove it (after a yes), and Try again asks for a source that stopped answering to be read again.
 */
export function SourcesScreen({ sources, citations, problem }: SourcesPage) {
  const t = useTranslations("Screens.F6")
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [removing, setRemoving] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const open = sources.find((source) => source.id === openId) ?? null
  const removed = sources.find((source) => source.id === removing)
  const run = (write: () => Promise<{ ok: boolean; error?: string }>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await write()
      if (!result.ok) setFailure(result.error ?? "generic")
    })
  }
  return (
    <>
      <SourcesView
        sources={sources}
        citations={citations}
        problem={problem}
        failure={failure}
        onAdd={() => setAdding(true)}
        onOpenSource={setOpenId}
        onReconnect={(id) => run(() => retryKnowledgeSource(id))}
        onOpenDocuments={() => router.push("/knowledge")}
      />
      <AddSourceDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSave={addKnowledgeSource}
      />
      <SourceDialog
        source={open}
        onClose={() => setOpenId(undefined)}
        onSave={(change) => editKnowledgeSource(open?.id ?? "", change)}
        onRemove={() => {
          setRemoving(openId)
          setOpenId(undefined)
        }}
      />
      <ConfirmDialog
        open={Boolean(removed)}
        destructive
        title={t("removeTitle", { name: removed?.name ?? "" })}
        description={t("removeDescription")}
        confirmLabel={t("removeConfirm")}
        cancelLabel={t("cancel")}
        onOpenChange={(next) => !next && setRemoving(undefined)}
        onConfirm={() => {
          const id = removing
          setRemoving(undefined)
          if (id) run(() => removeKnowledgeSource(id))
        }}
      />
    </>
  )
}
