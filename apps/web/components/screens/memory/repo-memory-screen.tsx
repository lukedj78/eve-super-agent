"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import {
  addNote,
  addRepo,
  editNote,
  removeNote,
} from "@/lib/repo-memory/actions"
import type { RepoMemoryPage } from "@/lib/repo-memory/data"

import { ConfirmDialog } from "./memory-parts"
import { AddRepoDialog, RepoMemoryView, RepoNoteDialog } from "./f9-repo-memory"

/**
 * Repository memory (F9) with its writes: the repository chosen lives in the address (`?repo=`), a note is added or
 * edited in a dialog and removed after a yes. Members read only.
 */
export function RepoMemoryScreen({
  repos,
  repoId,
  notes,
  readOnly,
}: RepoMemoryPage) {
  const t = useTranslations("Screens.F9")
  const router = useRouter()
  const pathname = usePathname()
  const [noteDialog, setNoteDialog] = useState<{ id?: string } | null>(null)
  const [repoDialog, setRepoDialog] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const repo = repos.find((item) => item.id === repoId)
  const editing = noteDialog?.id
    ? notes.find((note) => note.id === noteDialog.id)
    : undefined
  const show = (id: string) =>
    router.replace(`${pathname}?repo=${encodeURIComponent(id)}`, {
      scroll: false,
    })
  return (
    <>
      <RepoMemoryView
        repos={repos}
        repoId={repoId}
        notes={notes}
        readOnly={readOnly}
        failure={failure}
        onRepoChange={(id) => {
          setFailure(null)
          show(id)
        }}
        onAdd={() => setNoteDialog({})}
        onAddRepo={() => setRepoDialog(true)}
        onEdit={(id) => setNoteDialog({ id })}
        onDelete={setDeleting}
      />
      {!readOnly && (
        <>
          <RepoNoteDialog
            open={noteDialog !== null}
            repo={repo?.name ?? ""}
            note={editing}
            onClose={() => setNoteDialog(null)}
            onSave={(draft) =>
              editing ? editNote(editing.id, draft) : addNote(repoId, draft)
            }
          />
          <AddRepoDialog
            open={repoDialog}
            onClose={() => setRepoDialog(false)}
            onSave={async (name) => {
              const result = await addRepo(name)
              if (result.ok && result.id) show(result.id)
              return result
            }}
          />
          <ConfirmDialog
            open={Boolean(deleting)}
            destructive
            title={t("deleteTitle")}
            description={t("deleteDescription")}
            confirmLabel={t("deleteConfirm")}
            cancelLabel={t("cancel")}
            onOpenChange={(open) => !open && setDeleting(undefined)}
            onConfirm={() => {
              const id = deleting
              setDeleting(undefined)
              if (!id) return
              setFailure(null)
              startTransition(async () => {
                const result = await removeNote(id)
                if (!result.ok) setFailure(result.error)
              })
            }}
          />
        </>
      )}
    </>
  )
}
