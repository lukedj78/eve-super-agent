import { notFound } from "next/navigation"

import { boardsEnabled } from "@/components/boards/enabled"
import { BoardScreen } from "@/components/boards/board-screen"
import type { BoardState } from "@/components/boards/registry"

// A board: one screen in one state (?state=ready|loading|empty|error|extra-…), drawn with sample data. Only in
// development, or where EVE_BOARDS=1: it is a design tool, not a page of the product.
export default async function BoardPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly screen: string }>
  readonly searchParams: Promise<{ readonly state?: string }>
}) {
  if (!boardsEnabled()) notFound()
  const [{ screen }, { state }] = await Promise.all([params, searchParams])
  return <BoardScreen id={screen} state={(state ?? "ready") as BoardState} />
}
