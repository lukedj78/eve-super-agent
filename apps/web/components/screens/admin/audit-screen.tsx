"use client"

import { useMemo, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import { undoAuditEvent } from "@/lib/admin/actions"

import {
  AuditView,
  type AuditEvent,
  type AuditFilter,
  type AuditRange,
} from "./h5-audit"

const matches = (event: AuditEvent, filter: AuditFilter) =>
  filter === "all" ||
  (filter === "agent" && !!event.who.agent) ||
  (filter === "people" && !event.who.agent && event.kind !== "signin") ||
  (filter === "signins" && event.kind === "signin")

/** A CSV cell: quoted, with its quotes doubled. */
const cell = (value: string) => `"${value.replaceAll('"', '""')}"`

/**
 * The audit trail (H5) with its filter, search, export and undo. The period is in the address and read on the server;
 * the filter and the search work on the events already read.
 */
export function AuditScreen({
  events,
  range,
}: {
  events: AuditEvent[]
  range: AuditRange
}) {
  const t = useTranslations("Screens.H5")
  const router = useRouter()
  const pathname = usePathname()
  const [filter, setFilter] = useState<AuditFilter>("all")
  const [query, setQuery] = useState("")
  const [undone, setUndone] = useState<string>()
  const [undoing, setUndoing] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase()
    return events.filter(
      (event) =>
        matches(event, filter) &&
        (!words ||
          [event.change, event.who.name, event.onBehalfOf ?? "", event.where]
            .join(" ")
            .toLowerCase()
            .includes(words))
    )
  }, [events, filter, query])

  const who = (event: AuditEvent) =>
    event.who.agent && event.onBehalfOf
      ? t("eveFor", { name: event.onBehalfOf })
      : event.who.name

  // The events on screen, as a CSV file the browser saves: when (UTC), who, change, where.
  const exportShown = () => {
    const rows = [
      [t("when"), t("who"), t("change"), t("where")],
      ...shown.map((event) => [
        event.at ?? event.when,
        who(event),
        event.change,
        event.where,
      ]),
    ]
    const csv = rows.map((row) => row.map(cell).join(",")).join("\r\n")
    const url = URL.createObjectURL(
      new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" })
    )
    const link = document.createElement("a")
    link.href = url
    link.download = `audit-trail-${range}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AuditView
      events={shown}
      filter={filter}
      range={range}
      query={query}
      filtered={events.length > 0 && shown.length === 0}
      undone={undone}
      undoing={undoing}
      failure={failure}
      onFilterChange={setFilter}
      onSearch={setQuery}
      onClearFilters={() => {
        setFilter("all")
        setQuery("")
      }}
      onRangeChange={(next) =>
        router.replace(next === "7d" ? pathname : `${pathname}?range=${next}`)
      }
      onExport={exportShown}
      onUndo={(id) => {
        const event = events.find((e) => e.id === id)
        setFailure(null)
        setUndone(undefined)
        setUndoing(id)
        startTransition(async () => {
          const result = await undoAuditEvent(id)
          setUndoing(undefined)
          if (result.ok) setUndone(event?.change)
          else setFailure(result.error)
        })
      }}
    />
  )
}
