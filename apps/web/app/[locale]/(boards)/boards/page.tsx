import { notFound } from "next/navigation"
import { connection } from "next/server"

import { BoardIndex } from "@/components/boards/board-index"
import { boardsEnabled } from "@/components/boards/enabled"

// The list of boards (development only, or where EVE_BOARDS=1). Read at request time, not at build: the browser tests
// turn the boards on when they start the production build (e2e/stack.ts).
export default async function BoardsPage() {
  await connection()
  if (!boardsEnabled()) notFound()
  return <BoardIndex />
}
