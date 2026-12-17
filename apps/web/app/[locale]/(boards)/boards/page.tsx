import { notFound } from "next/navigation"

import { BoardIndex } from "@/components/boards/board-index"
import { boardsEnabled } from "@/components/boards/enabled"

// The list of boards (development only).
export default function BoardsPage() {
  if (!boardsEnabled()) notFound()
  return <BoardIndex />
}
