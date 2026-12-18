"use client"

import type { ReactNode } from "react"
import { Icon } from "@eve-super-agent/ui/components/icon"

// Parts of the settings pages (DESIGN.md, Pagine di impostazioni).

/** The settings column: the page's full width, like every other page, the head and the cards 24px apart. */
export function SettingsColumn({ children }: { children: ReactNode }) {
  return <div className="grid gap-6">{children}</div>
}

/** "Saved", beside the Save button once the last save went through; read out by screen readers. */
export function SavedNote({
  shown,
  children,
}: {
  shown: boolean
  children: ReactNode
}) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 text-sm text-success"
    >
      {shown && (
        <>
          <Icon name="circle-check" />
          {children}
        </>
      )}
    </span>
  )
}
