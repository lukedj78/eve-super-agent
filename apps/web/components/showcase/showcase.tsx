"use client"

import { useState } from "react"

import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@eve-super-agent/ui/components/segmented-control"

import { ModeProvider, type ThemeMode } from "./demo"
import { Chat } from "./sections/chat"
import { Components } from "./sections/components"
import { Foundations } from "./sections/foundations"
import { Knowledge } from "./sections/knowledge"
import { Navigation } from "./sections/navigation"
import { Admin } from "./sections/admin"
import { Pages } from "./sections/pages"
import { Settings } from "./sections/settings"

// One entry per section. A new section is added here and in its file: see rule R-1 in .workflow/tasks.md.
const sections = [
  { id: "foundations", label: "Foundations" },
  { id: "components", label: "Components" },
  { id: "navigation", label: "Navigation" },
  { id: "settings", label: "Settings parts" },
  { id: "pages", label: "Page parts" },
  { id: "admin", label: "Admin parts" },
  { id: "knowledge", label: "Knowledge parts" },
  { id: "chat", label: "Chat and agent" },
] as const

export function Showcase({ title, intro }: { title: string; intro: string }) {
  const [mode, setMode] = useState<ThemeMode>("both")
  return (
    <ModeProvider value={mode}>
      <main className="mx-auto flex max-w-(--page-max-width) flex-col gap-12 px-(--page-gutter,24px) py-12">
        <header className="flex flex-col gap-4">
          <h1 className="text-(length:--text-heading) leading-(--leading-heading) font-(--font-weight-heading)">{title}</h1>
          <p className="max-w-prose text-(length:--text-body) text-muted-foreground">{intro}</p>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl aria-label="Theme shown" value={mode} onValueChange={(next) => next && setMode(next as ThemeMode)}>
              <SegmentedControlIndicator />
              <SegmentedControlItem value="light">Light</SegmentedControlItem>
              <SegmentedControlItem value="dark">Dark</SegmentedControlItem>
              <SegmentedControlItem value="both">Both</SegmentedControlItem>
            </SegmentedControl>
            <Badge variant="outline">Light: Ramp on white</Badge>
            <Badge variant="outline">Dark: Mercury</Badge>
          </div>
          <nav aria-label="Sections" className="flex flex-wrap gap-2">
            {sections.map(({ id, label }) => (
              <Button key={id} variant="outline" size="sm" render={<a href={`#${id}`} />}>
                {label}
              </Button>
            ))}
          </nav>
        </header>
        <Foundations />
        <Components />
        <Navigation />
        <Settings />
        <Pages />
        <Admin />
        <Knowledge />
        <Chat />
      </main>
    </ModeProvider>
  )
}
