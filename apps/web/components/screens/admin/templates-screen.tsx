"use client"

import { useState } from "react"

import { usePathname, useRouter } from "@/i18n/navigation"

import { TemplatesView, type TemplateFilter } from "./h13-templates"

/** Eve templates (H13): the filter lives in the address (`?show=web`), the search in the page. */
export function TemplatesScreen({
  filter: initial,
  boards,
}: {
  filter: TemplateFilter
  boards: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [filter, setFilter] = useState(initial)
  const [query, setQuery] = useState("")
  return (
    <TemplatesView
      filter={filter}
      query={query}
      boards={boards}
      onSearch={setQuery}
      onFilterChange={(next) => {
        setFilter(next)
        router.replace(next === "all" ? pathname : `${pathname}?show=${next}`, {
          scroll: false,
        })
      }}
    />
  )
}
