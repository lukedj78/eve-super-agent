"use client"

import { useState } from "react"

import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@eve-super-agent/ui/components/segmented-control"
import { Toaster } from "@eve-super-agent/ui/components/toast"

import { ModeProvider, type ThemeMode } from "./demo"
import { Access } from "./sections/access"
import { Agent } from "./sections/agent"
import { Feedback } from "./sections/feedback"
import { Forms } from "./sections/forms"
import { Foundations } from "./sections/foundations"
import { Overlays } from "./sections/overlays"
import { ShellSection } from "./sections/shell"
import { Surfaces } from "./sections/surfaces"

// One entry per section. A new section is added here and in its file: see rule R-1 in .workflow/tasks.md.
const sections = [
  { id: "foundations", label: "Foundations" },
  { id: "forms", label: "Buttons and fields" },
  { id: "feedback", label: "Status and loading" },
  { id: "surfaces", label: "Surfaces and tables" },
  { id: "overlays", label: "Overlays" },
  { id: "shell", label: "App shell" },
  { id: "agent", label: "Agent and chat" },
  { id: "access", label: "Access and settings" },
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
        <Forms />
        <Feedback />
        <Surfaces />
        <Overlays />
        <ShellSection />
        <Agent />
        <Access />
      </main>
      <Toaster />
    </ModeProvider>
  )
}
