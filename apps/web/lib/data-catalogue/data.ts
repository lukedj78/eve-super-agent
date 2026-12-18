import "server-only"

import { getDb, listDataModels } from "@eve-super-agent/db"
import { getFormatter } from "next-intl/server"

import type {
  DataModel,
  DataModelDetail,
} from "@/components/screens/memory/f10-data-catalogue"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// The data catalogue (F10) as the page shows it: the workspace's documented models and the one open, by `?model=`,
// the first by name otherwise. Owners and admins only.

export type DataCataloguePage = {
  models: DataModel[]
  selected?: DataModelDetail
}

/** F10, for owners and admins; null for a member. */
export async function getDataCataloguePage(
  modelId?: string
): Promise<DataCataloguePage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const [records, format] = await Promise.all([
    listDataModels(getDb(), tenant.organizationId),
    getFormatter(),
  ])
  const open = records.find((record) => record.id === modelId) ?? records[0]
  return {
    models: records.map((record) => ({
      id: record.id,
      name: record.name,
      description: record.description,
      columns: record.columns,
      access: record.access,
    })),
    selected: open && {
      id: open.id,
      name: open.name,
      description: open.description,
      location: open.location,
      rows: open.rowCount ?? undefined,
      updated: format.dateTime(open.updatedAt, {
        month: "short",
        day: "numeric",
      }),
      access: open.access,
      columns: open.columnList,
      examples: open.examples,
    },
  }
}
