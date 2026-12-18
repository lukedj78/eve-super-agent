"use client"

import { useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import { removeFromLibrary, uploadToLibrary } from "@/lib/library/actions"

import {
  LibraryUploadDialog,
  LibraryView,
  type Asset,
  type LibraryFilter,
} from "./f7-library"

/** The library (F7) with its filter, search, upload, open, download and delete after a yes. */
export function LibraryScreen({
  assets,
  chats,
}: {
  assets: Asset[]
  chats: Record<string, string>
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<LibraryFilter>("all")
  const [query, setQuery] = useState("")
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const words = query.trim().toLowerCase()
  const shown = assets.filter(
    (asset) =>
      (filter === "all" || asset.kind === filter) &&
      (!words || asset.name.toLowerCase().includes(words))
  )
  const file = (id: string, inline: boolean) =>
    `/api/library/${encodeURIComponent(id)}${inline ? "?inline=1" : ""}`
  return (
    <>
      <LibraryView
        assets={shown}
        total={assets.length}
        filter={filter}
        query={query}
        failure={failure}
        deleting={assets.find((asset) => asset.id === deletingId)}
        onFilterChange={setFilter}
        onQueryChange={setQuery}
        onClear={() => {
          setFilter("all")
          setQuery("")
        }}
        onUpload={() => setUploading(true)}
        onOpen={(id) => window.open(file(id, true), "_blank", "noopener")}
        onDownload={(id) => window.location.assign(file(id, false))}
        onOpenChat={(id) => chats[id] && router.push(`/chat/${chats[id]}`)}
        onDelete={setDeletingId}
        onCancelDelete={() => setDeletingId(undefined)}
        onConfirmDelete={(id) => {
          setDeletingId(undefined)
          setFailure(null)
          startTransition(async () => {
            const result = await removeFromLibrary(id)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
      <LibraryUploadDialog
        open={uploading}
        onClose={() => setUploading(false)}
        onUpload={(upload, personal) => {
          const form = new FormData()
          form.set("file", upload)
          form.set("personal", String(personal))
          return uploadToLibrary(form)
        }}
      />
    </>
  )
}
