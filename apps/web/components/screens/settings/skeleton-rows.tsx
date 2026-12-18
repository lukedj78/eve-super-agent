"use client"

import { Fragment } from "react"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

// The loading shape of the settings area's cards: a `Card size="sm"` head and rows that run to the card's edges, as
// the loaded ones do, at their height (a title line as tall as a badge, a detail line under it, the rules between).

/** One title line (24px, a badge's height) and one detail line (16px), as an Item's two lines measure. */
export function SkeletonLines() {
  return (
    <ItemContent>
      <div className="flex h-6 items-center">
        <Skeleton shape="line" className="h-3.5 w-40 max-w-full" />
      </div>
      <div className="flex h-4 items-center">
        <Skeleton shape="line" className="h-3 w-64 max-w-full" />
      </div>
    </ItemContent>
  )
}

/** `actions`: how many controls end a row (the second hides on a phone); `control`: what the first one is. */
export function SkeletonRows({
  rows,
  media = true,
  actions = 1,
  control = "button",
}: {
  rows: number
  /** An icon's square at the start (32px). */
  media?: boolean
  actions?: 0 | 1 | 2
  control?: "button" | "switch" | "badge"
}) {
  return (
    <ItemGroup bleed>
      {Array.from({ length: rows }, (_, i) => (
        <Fragment key={i}>
          {i > 0 && <ItemSeparator />}
          <Item size="sm">
            {media && <Skeleton shape="box" className="size-8 self-start" />}
            <SkeletonLines />
            {actions > 0 && (
              <ItemActions>
                {control === "switch" ? (
                  <Skeleton shape="pill" className="h-5 w-9" />
                ) : control === "badge" ? (
                  <Skeleton shape="pill" className="h-6 w-16" />
                ) : (
                  <Skeleton shape="field" className="h-8 w-28" />
                )}
                {actions > 1 && (
                  <Skeleton shape="field" className="h-8 w-24 max-md:hidden" />
                )}
              </ItemActions>
            )}
          </Item>
        </Fragment>
      ))}
    </ItemGroup>
  )
}

/** A `Card size="sm"` head: the title's 20px line and its description's 18px line, 2px apart. */
export function SkeletonCardHead() {
  return (
    <div className="grid gap-0.5">
      <div className="flex h-5 items-center">
        <Skeleton shape="line" className="h-3.5 w-40" />
      </div>
      <div className="flex h-4.5 items-center">
        <Skeleton shape="line" className="h-3 w-full max-w-md" />
      </div>
    </div>
  )
}

/**
 * A table in a `Card size="sm"` (appearance card) while it loads: its head, then rows of the loaded height (32px of
 * content, 12px above and below) with the rules between them; on a phone only the first column and the badge.
 */
export function SkeletonTableRows({ rows }: { rows: number }) {
  return (
    <ItemGroup bleed>
      <Item size="sm">
        <div className="flex h-5 w-full items-center gap-4">
          <Skeleton shape="line" className="h-3 w-16" />
          <Skeleton shape="line" className="ms-auto h-3 w-16 max-md:hidden" />
        </div>
      </Item>
      {Array.from({ length: rows }, (_, i) => (
        <Fragment key={i}>
          <ItemSeparator />
          <Item size="sm">
            <div className="flex h-8 w-full items-center gap-4">
              <Skeleton shape="line" className="h-3.5 flex-[2]" />
              <Skeleton shape="line" className="h-3.5 flex-[2] max-md:hidden" />
              <Skeleton shape="line" className="h-3.5 flex-1 max-md:hidden" />
              <Skeleton shape="pill" className="h-6 w-16" />
            </div>
          </Item>
        </Fragment>
      ))}
    </ItemGroup>
  )
}
