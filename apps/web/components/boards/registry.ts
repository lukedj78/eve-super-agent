import type { ReactNode } from "react"

import type { BoardNavKey } from "./board-nav"

// The screens the boards draw: each with its place in the app (sidebar entry, trail, route) and one drawing per state.
// A state the inventory does not declare for a screen still gets drawn when it can happen (every screen that reads
// data has a loading state); `states` lists the ones the board shows side by side, in this order.
export type BoardState = "ready" | "loading" | "empty" | "error" | `extra-${string}`

export type BoardEntry = {
  id: string
  title: string
  area: string
  route: string
  /** The sidebar entry that is active on this screen; "none" for a page outside the shell. */
  nav: BoardNavKey
  crumbs: readonly string[]
  states: readonly BoardState[]
  /** "app": inside the shell. "bare": the whole window (a page outside the shell, a channel mock). */
  frame?: "app" | "bare"
  /** The page runs to the panel's edges (AppPage `wide`). */
  wide?: boolean
  /** The view draws the whole panel itself, under the top bar (a conversation column, a full-screen console). */
  panel?: boolean
  render: (state: BoardState) => ReactNode
}

export type BoardArea = { key: string; label: string; entries: readonly BoardEntry[] }
