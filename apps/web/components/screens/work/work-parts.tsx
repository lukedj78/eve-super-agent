"use client"

import type { ReactNode } from "react"

// Small pieces the work surfaces (area E) share and that no primitive draws: the small uppercase label over a group
// of rows or facts (DESIGN.md, «etichette piccole maiuscole con letter-spacing 0.05em»), and a pair of facts as a
// definition list, which CardContent lays out in two columns.

/** The small uppercase label over a group of rows inside a card (12px, 0.05em, muted). */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="text-caption font-label tracking-(--tracking-label) text-muted-foreground uppercase">
      {children}
    </div>
  )
}

/** Facts as name and value; inside a CardContent they sit in two columns. */
export function Facts({
  items,
}: {
  items: readonly { label: ReactNode; value: ReactNode }[]
}) {
  return (
    <dl>
      {items.map((item, i) => (
        <div key={i} className="contents">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Two letters for a person's avatar. */
export function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
}
