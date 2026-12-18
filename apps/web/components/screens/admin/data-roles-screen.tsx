"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import { addRole, changeRole, removeRole } from "@/lib/data-roles/actions"

import {
  DataRoleDialog,
  DataRolesView,
  type DataRole,
  type DataRoleFilter,
  type DataSource,
} from "./h12-data-roles"

/**
 * Data roles (H12) with its writes: the filter lives in the address (`?show=channels`), Add role and the pencil of a
 * row open the same dialog, and the page says what changed once the dialog closes.
 */
export function DataRolesScreen({
  sources,
  roles,
  candidates,
  filter: initial,
}: {
  sources: DataSource[]
  roles: DataRole[]
  candidates: { id: string; name: string }[]
  filter: DataRoleFilter
}) {
  const t = useTranslations("Screens.H12")
  const router = useRouter()
  const pathname = usePathname()
  const [filter, setFilter] = useState(initial)
  const [dialog, setDialog] = useState<{ id?: string } | null>(null)
  const [saved, setSaved] = useState<string>()
  const editing = dialog?.id
    ? roles.find((role) => role.id === dialog.id)
    : undefined
  const show = (next: DataRoleFilter) => {
    setFilter(next)
    router.replace(next === "people" ? pathname : `${pathname}?show=${next}`, {
      scroll: false,
    })
  }
  return (
    <>
      <DataRolesView
        sources={sources}
        roles={roles}
        filter={filter}
        saved={saved}
        onFilterChange={show}
        onAdd={() => setDialog({})}
        onEdit={(id) => setDialog({ id })}
      />
      <DataRoleDialog
        open={dialog !== null}
        sources={sources}
        role={editing}
        candidates={candidates}
        onClose={() => setDialog(null)}
        onSave={async (draft) => {
          setSaved(undefined)
          const result = editing
            ? await changeRole(editing.id, draft)
            : await addRole(draft)
          if (!result.ok) return result
          setSaved(
            t("savedRole", { name: result.name, role: draft.role.trim() })
          )
          if (!editing) show(draft.kind === "person" ? "people" : "channels")
          return { ok: true }
        }}
        onRemove={
          editing
            ? async () => {
                setSaved(undefined)
                const result = await removeRole(editing.id)
                if (!result.ok) return result
                setSaved(t("savedRemoved", { name: result.name }))
                return { ok: true }
              }
            : undefined
        }
      />
    </>
  )
}
