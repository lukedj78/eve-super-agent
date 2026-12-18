import "server-only"

import {
  findPages,
  getDb,
  getPage,
  isKnowledgeManager,
  knowledgeGraph,
  listPages,
  listProposals,
} from "@eve-super-agent/db"

import { getReader } from "./data"

// What the wiki pages read (N7, N8, N10, N11), narrowed to the workspace of the session and to what this reader may
// open, through the same functions the agent's wiki tools will use.

export async function getWikiIndex() {
  const reader = await getReader()
  const db = getDb()
  const [pages, proposals] = await Promise.all([
    listPages(db, reader),
    listProposals(db, reader, null),
  ])
  return { pages, proposals, manager: isKnowledgeManager(reader) }
}

export async function getWikiPage(slug: string) {
  const reader = await getReader()
  const db = getDb()
  const page = await getPage(db, reader, slug)
  if (!page) return null
  const [pages, graph] = await Promise.all([
    listPages(db, reader),
    knowledgeGraph(db, reader, { documents: true, tags: false }),
  ])
  return { page, pages, graph, manager: isKnowledgeManager(reader) }
}

export async function getWikiGraph() {
  const reader = await getReader()
  return knowledgeGraph(getDb(), reader, { documents: true, tags: true })
}

/** Pages whose title has the typed words, for [[ completion. */
export async function findWikiPages(typed: string) {
  const reader = await getReader()
  return findPages(getDb(), reader, typed.slice(0, 80), 6)
}
