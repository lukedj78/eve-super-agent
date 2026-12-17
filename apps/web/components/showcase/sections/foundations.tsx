"use client"

import type { CSSProperties } from "react"

import { Separator } from "@eve-super-agent/ui/components/separator"
import { Kbd, KbdGroup } from "@eve-super-agent/ui/components/kbd"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import { Caption, Demo, Section } from "../demo"

// The roles from DESIGN.md: each one is a CSS variable, so a swatch is the real colour in the real theme.
const roles = [
  { group: "Surfaces", names: ["background", "card", "popover", "selected"] },
  { group: "Text and lines", names: ["foreground", "muted-foreground", "border", "border-muted", "ring"] },
  { group: "Action", names: ["primary"] },
  { group: "Status", names: ["success", "warning", "destructive", "info", "violet"] },
] as const

const scale = [
  { token: "display", sample: "64", size: "var(--text-display)" },
  { token: "heading-lg", sample: "40", size: "var(--text-heading-lg)" },
  { token: "heading", sample: "28", size: "var(--text-heading)" },
  { token: "heading-sm", sample: "24", size: "var(--text-heading-sm)" },
  { token: "subheading", sample: "18", size: "var(--text-subheading)" },
  { token: "body", sample: "14", size: "var(--text-body)" },
  { token: "caption", sample: "12", size: "var(--text-caption)" },
] as const

const radii = [
  { name: "check", value: "4px", cls: "rounded-[4px]" },
  { name: "sm / input / pill", value: "6px", cls: "rounded-sm" },
  { name: "surface", value: "12px", cls: "rounded-surface" },
] as const

export function Foundations() {
  return (
    <Section
      id="foundations"
      title="Foundations"
      description="Colour roles, type, radii and motion, drawn from the theme variables. The yellow belongs to the main action alone; status has its own colours."
    >
      <Demo title="Colour roles" items={["base"]} wide>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(11rem,1fr))]">
          {roles.map(({ group, names }) => (
            <div key={group} className="flex flex-col gap-2">
              <Caption>{group}</Caption>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {names.map((name) => (
                  <li key={name} className="flex items-center gap-3 text-(length:--text-caption)">
                    <span
                      className="size-8 shrink-0 rounded-sm border border-border-muted bg-(--swatch)"
                      style={{ "--swatch": `var(--${name})` } as CSSProperties}
                    />
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Demo>

      <Demo title="Type scale" items={["typography"]}>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {scale.map(({ token, sample, size }) => (
            <li key={token} className="flex items-baseline justify-between gap-4">
              <span
                className="text-(length:--sample-size) leading-tight font-(--font-weight-heading) tracking-(--tracking-display)"
                style={{ "--sample-size": size } as CSSProperties}
              >
                {sample}
              </span>
              <span className="text-(length:--text-caption) text-muted-foreground">{token}</span>
            </li>
          ))}
        </ul>
        <Separator />
        <Typeset preset="chat">
          <p>Chat copy sets in one weight: hierarchy comes from size and space, not boldness.</p>
        </Typeset>
        <p className="m-0 font-mono text-(length:--text-caption)">search_orders · font-mono for identifiers</p>
      </Demo>

      <Demo title="Radii, motion and keys" items={["kbd", "separator"]}>
        <Caption>Radii</Caption>
        <div className="flex flex-wrap items-end gap-3">
          {radii.map(({ name, value, cls }) => (
            <div key={name} className="flex flex-col items-center gap-1 text-(length:--text-caption) text-muted-foreground">
              <span className={`size-12 border border-border ${cls}`} />
              {value}
              <span>{name}</span>
            </div>
          ))}
        </div>
        <Separator />
        <Caption>Motion</Caption>
        <p className="m-0 text-(length:--text-caption) text-muted-foreground">
          160 ms on cubic-bezier(0.2, 0, 0, 1); reduced by the motion speed token and by prefers-reduced-motion.
        </p>
        <Separator />
        <Caption>Shortcuts</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
          <Kbd>D</Kbd>
          <span className="text-(length:--text-caption) text-muted-foreground">D switches the theme</span>
        </div>
      </Demo>
    </Section>
  )
}
