"use client"

import { useState } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"

import {
  TemplatesView,
  type TemplateFilter,
  type TemplatesTab,
} from "./h13-templates"

/**
 * Eve templates (H13): the tab and the list's filter live in the address (`?view=list&show=web`), the searches in the
 * page.
 */
export function TemplatesScreen({
  view: initialView,
  filter: initial,
  boards,
}: {
  view: TemplatesTab
  filter: TemplateFilter
  boards: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [view, setView] = useState(initialView)
  const [filter, setFilter] = useState(initial)
  const [query, setQuery] = useState("")
  const go = (nextView: TemplatesTab, nextFilter: TemplateFilter) => {
    const params = new URLSearchParams()
    if (nextView === "list") params.set("view", "list")
    if (nextView === "list" && nextFilter !== "all")
      params.set("show", nextFilter)
    const search = params.toString()
    router.replace(search ? `${pathname}?${search}` : pathname, {
      scroll: false,
    })
  }
  return (
    <TemplatesView
      view={view}
      filter={filter}
      query={query}
      boards={boards}
      onSearch={setQuery}
      onViewChange={(next) => {
        setView(next)
        go(next, filter)
      }}
      onFilterChange={(next) => {
        setFilter(next)
        go(view, next)
      }}
    />
  )
}
