"use client"

import { createContext, use, type ReactNode } from "react"

import { Badge } from "@eve-super-agent/ui/components/badge"
import { Card, CardContent } from "@eve-super-agent/ui/components/card"

export type ThemeMode = "light" | "dark" | "both"

const ModeContext = createContext<ThemeMode>("light")

export const ModeProvider = ModeContext.Provider

/**
 * One section of the sheet: an anchor, a heading, and what it shows. Every demo inside is a `Demo`.
 * Adding a component to the app means adding its `Demo` here (see `.workflow/tasks.md`, rule R-1).
 */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-(length:--text-heading-sm) leading-(--leading-heading-sm) font-(--font-weight-heading)">
          {title}
        </h2>
        {description ? <p className="max-w-prose text-(length:--text-body) text-muted-foreground">{description}</p> : null}
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,26rem),1fr))]">{children}</div>
    </section>
  )
}

function Panel({ dark, children }: { dark?: boolean; children: ReactNode }) {
  // The dark panel scopes `.dark` on a plain wrapper, so the card and everything in it read the dark tokens.
  return (
    <div className={dark ? "dark" : undefined}>
      <Card>
        <CardContent>
          <div className="flex flex-col gap-4">{children}</div>
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * A titled panel with the item it covers. The theme switch on the page decides whether it is drawn light,
 * dark or both side by side (the dark one is a scoped `.dark`, so the tokens are the real ones).
 */
export function Demo({
  title,
  items,
  wide,
  children,
}: {
  title: string
  /** The ui-agent items (or states) this panel shows, as the registry names them. */
  items?: string[]
  /** Spans the whole row, for a table, a shell or a full chat. */
  wide?: boolean
  children: ReactNode | (() => ReactNode)
}) {
  const mode = use(ModeContext)
  const draw = () => (typeof children === "function" ? children() : children)
  const modes = mode === "both" ? (["light", "dark"] as const) : ([mode] as const)
  return (
    <div className={wide || mode === "both" ? "col-span-full flex flex-col gap-2" : "flex flex-col gap-2"} data-showcase-demo>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-(length:--text-body) font-(--font-weight-label)">{title}</h3>
        {items?.map((item) => (
          <Badge key={item} variant="outline" size="sm">
            {item}
          </Badge>
        ))}
      </div>
      <div
        className={
          modes.length > 1
            ? "grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]"
            : "grid gap-4"
        }
      >
        {modes.map((one) => (
          <Panel key={one} dark={one === "dark"}>
            {draw()}
          </Panel>
        ))}
      </div>
    </div>
  )
}

/** A small caption above a group of samples inside one panel. */
export function Caption({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 text-(length:--text-caption) tracking-(--tracking-label) text-muted-foreground uppercase">
      {children}
    </p>
  )
}
