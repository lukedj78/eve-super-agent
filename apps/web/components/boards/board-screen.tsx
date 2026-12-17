"use client"

import { BoardFrame } from "./board-frame"
import { BOARD_AREAS } from "./areas"
import type { BoardState } from "./registry"

// One board: a screen of the inventory in one state, inside the shell (or the whole window when it lives outside it).
// The screenshot script (scripts/boards-shot.mjs) opens it at 1440x900 and 390x844, light and dark.
export function BoardScreen({ id, state }: { id: string; state: BoardState }) {
  const entry = BOARD_AREAS.flatMap((area) => area.entries).find(
    (e) => e.id === id,
  )
  if (!entry) return null
  const body = entry.render(state)
  if (entry.frame === "bare") return <div className="min-h-svh">{body}</div>
  return (
    <BoardFrame
      active={entry.nav}
      crumbs={entry.crumbs}
      wide={entry.wide}
      panel={entry.panel}
    >
      {body}
    </BoardFrame>
  )
}
