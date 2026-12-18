"use client"

import { useState } from "react"

import { ApiDocsView, type ApiEndpoint } from "./e2-api-docs"

/** The API docs page's view, with the open endpoint kept as the person picks it and the spec saved on Download (E2). */
export function ApiDocsScreen(props: {
  endpoints: ApiEndpoint[]
  baseUrl: string
  workspace: string
}) {
  const [selectedId, setSelectedId] = useState(props.endpoints[0]?.id)
  return (
    <ApiDocsView
      {...props}
      selectedId={selectedId}
      onSelect={(id) => {
        setSelectedId(id)
        // Below 1024px the endpoint opens under the list: bring it into view.
        if (window.matchMedia("(max-width: 1023px)").matches)
          requestAnimationFrame(() =>
            document
              .getElementById("endpoint-detail")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          )
      }}
      downloadHref="/api/openapi"
    />
  )
}
