import type { MemoryCategory } from "@eve-super-agent/db"

// F3: what another assistant remembers, pasted as text, read line by line without a model. Each line that reads as a
// fact becomes one, with its kind guessed from its words (preferences unless people, projects or routines say
// otherwise); a line too long, or with no words, is reported by its number instead of being guessed at.

export type ReadFact = { line: number; text: string; category: MemoryCategory }
export type ReadResult = { facts: ReadFact[]; unread: number[] }

const LONGEST = 500

const KINDS: [MemoryCategory, RegExp][] = [
  [
    "people",
    /\b(wife|husband|partner|son|daughter|sister|brother|mother|father|mum|mom|dad|friend|colleague|boss|manager|team ?mate|leads?|reports? to|works? with|moglie|marito|figli[oa]|sorella|fratello|madre|padre|amic[oa]|collega|capo|responsabile)\b/i,
  ],
  [
    "work",
    /\b(every|each|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|mornings?|evenings?|routine|standup|stand-up|ogni|tutti i|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|mattina|sera)\b/i,
  ],
  [
    "projects",
    /\b(project|launch|client|product|building|working on|roadmap|deadline|progetto|lancio|cliente|prodotto|scadenza)\b/i,
  ],
]

export function categoryOf(text: string): MemoryCategory {
  return KINDS.find(([, words]) => words.test(text))?.[0] ?? "preferences"
}

/** A heading the other assistant put over its list ("Preferences:", "## People"), not a fact. */
const HEADING = /^(#+\s*)?[\p{L} ]{1,40}:$|^#+\s/u

export function readMemories(text: string): ReadResult {
  const facts: ReadFact[] = []
  const unread: number[] = []
  const seen = new Set<string>()
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1
    const trimmed = raw.trim()
    if (!trimmed || HEADING.test(trimmed)) return
    const fact = trimmed
      .replace(/^([-*•·–—]|\d+[.)]|\[[ x]\])\s+/i, "")
      .replace(/^\*\*(.+?)\*\*:?\s*/, "$1: ")
      .replace(/\s+/g, " ")
      .trim()
    if (fact.length > LONGEST || !/\p{L}{2}/u.test(fact))
      return void unread.push(line)
    const key = fact.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    facts.push({ line, text: fact, category: categoryOf(fact) })
  })
  return { facts, unread }
}
