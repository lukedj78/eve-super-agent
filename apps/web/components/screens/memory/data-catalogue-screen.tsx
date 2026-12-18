"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import {
  addModel,
  changeModelAccess,
  editModel,
  removeModel,
} from "@/lib/data-catalogue/actions"
import type { DataCataloguePage } from "@/lib/data-catalogue/data"

import { DataCatalogueView, DataModelDialog } from "./f10-data-catalogue"
import { ConfirmDialog } from "./memory-parts"

/**
 * The data catalogue (F10) with its writes: a row opens the table (`?model=`), the access select saves at once, the
 * pencil and Document a table open the dialog, and Remove table asks first.
 */
export function DataCatalogueScreen({ models, selected }: DataCataloguePage) {
  const t = useTranslations("Screens.F10")
  const router = useRouter()
  const pathname = usePathname()
  const [dialog, setDialog] = useState<"add" | "edit" | null>(null)
  const [removing, setRemoving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const show = (id: string) => router.replace(`${pathname}?model=${id}`)
  return (
    <>
      <DataCatalogueView
        models={models}
        selected={selected}
        failure={failure}
        onSelect={(id) => {
          setFailure(null)
          show(id)
        }}
        onAdd={() => setDialog("add")}
        onEdit={() => setDialog("edit")}
        onAccessChange={(id, access) => {
          setFailure(null)
          startTransition(async () => {
            const result = await changeModelAccess(id, access)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
      <DataModelDialog
        open={dialog !== null}
        model={dialog === "edit" ? selected : null}
        onClose={() => setDialog(null)}
        onSave={async (draft) => {
          if (dialog === "edit" && selected)
            return editModel(selected.id, draft)
          const result = await addModel(draft)
          if (result.ok && result.id) show(result.id)
          return result
        }}
        onRemove={() => {
          setDialog(null)
          setRemoving(true)
        }}
      />
      <ConfirmDialog
        open={removing && Boolean(selected)}
        destructive
        title={t("removeTitle", { name: selected?.name ?? "" })}
        description={t("removeDescription")}
        confirmLabel={t("removeConfirm")}
        cancelLabel={t("cancel")}
        onOpenChange={(next) => !next && setRemoving(false)}
        onConfirm={() => {
          const id = selected?.id
          setRemoving(false)
          if (!id) return
          startTransition(async () => {
            const result = await removeModel(id)
            if (!result.ok) return setFailure(result.error)
            router.replace(pathname)
          })
        }}
      />
    </>
  )
}
