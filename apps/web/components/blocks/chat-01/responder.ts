type TextBlock =
  | { kind: 'heading' | 'paragraph' | 'quote'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }

type Question = { question: string; choices: string[] }
type Answer = { question: string; answer: string }

type Part =
  | { type: 'text'; blocks: TextBlock[] }
  | { type: 'reasoning'; text: string; seconds: number; running: boolean }
  | { type: 'search'; query: string; running: boolean; stopped?: boolean }
  | { type: 'sources'; items: { title: string; detail: string }[] }
  | { type: 'question'; id: string; questions: Question[]; answers?: Answer[] }

type Mode = 'quick' | 'thorough'

const suggestions = [
  { label: 'Draft headlines', prompt: 'Draft three headlines for the fog essay, with a note on each.' },
  { label: 'Search the archive', prompt: 'Search the archive for our past winter stories.' },
  { label: 'Check a fact', prompt: 'Is it true the night buses started in 1964?' },
  { label: 'Plan the cover shoot', prompt: 'Help me plan the cover shoot. Ask me a few questions first.' },
]

const coverQuestions: Question[] = [
  {
    question: 'Where should the shoot happen?',
    choices: ['The harbour at dawn', 'The tram depot', 'The newsroom at night'],
  },
  {
    question: 'Who should be on the cover?',
    choices: ['A night-shift driver', 'Nobody, just the street', 'The fog itself'],
  },
]

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Stopped', 'AbortError'))
    })
  })

/** Text arrives a few words at a time, the way a model streams it. */
async function* stream(blocks: TextBlock[], before: Part[], signal: AbortSignal): AsyncGenerator<Part[]> {
  const words = (block: TextBlock) =>
    block.kind === 'list'
      ? block.items.join(' ').split(' ').length
      : block.kind === 'table'
        ? 1
        : block.text.split(' ').length
  const total = blocks.reduce((sum, block) => sum + words(block), 0)
  for (let shown = 0; shown < total; shown = Math.min(total, shown + 4)) {
    yield [...before, { type: 'text', blocks: cut(blocks, shown) }]
    await wait(35, signal)
  }
  yield [...before, { type: 'text', blocks }]
}

/** The blocks with only their first `count` words. */
function cut(blocks: TextBlock[], count: number): TextBlock[] {
  const out: TextBlock[] = []
  let left = count
  for (const block of blocks) {
    if (left <= 0) break
    if (block.kind === 'table') {
      out.push(block)
      left -= 1
    } else if (block.kind === 'list') {
      const items: string[] = []
      for (const item of block.items) {
        if (left <= 0) break
        const parts = item.split(' ')
        items.push(parts.slice(0, left).join(' '))
        left -= parts.length
      }
      out.push({ kind: 'list', items })
    } else {
      const parts = block.text.split(' ')
      out.push({ ...block, text: parts.slice(0, left).join(' ') })
      left -= parts.length
    }
  }
  return out
}

async function* think(text: string, seconds: number, before: Part[], signal: AbortSignal): AsyncGenerator<Part[]> {
  yield [...before, { type: 'reasoning', text, seconds, running: true }]
  await wait(seconds * 450, signal)
  yield [...before, { type: 'reasoning', text, seconds, running: false }]
}

/**
 * The reply to a prompt, part by part: each yield is the whole reply so far. A question
 * ends the reply until it's answered; call again with the answers to finish it.
 */
async function* respond(prompt: string, mode: Mode, signal: AbortSignal, answers?: Answer[]): AsyncGenerator<Part[]> {
  const asked = prompt.toLowerCase()
  let parts: Part[] = []
  // The time a model takes to start answering.
  await wait(500, signal)
  const last = async function* (gen: AsyncGenerator<Part[]>) {
    for await (const next of gen) {
      parts = next
      yield next
    }
  }

  if (answers) {
    const where = answers[0]?.answer ?? 'the street'
    const who = answers[1]?.answer ?? 'nobody'
    yield* last(
      stream(
        [
          { kind: 'heading', text: 'The cover shoot' },
          {
            kind: 'paragraph',
            text: `Location: ${where.toLowerCase()}. On the cover: ${who.toLowerCase()}. Here is how the day could run:`,
          },
          {
            kind: 'list',
            items: [
              'Scout the place the evening before and mark where the light falls.',
              'Shoot in the blue hour, before the first trams, while the fog is still low.',
              'Keep the top third of the frame empty for the masthead.',
              'Send ten picks to the art desk by noon; the cover is chosen at the 3 pm meeting.',
            ],
          },
        ],
        parts,
        signal,
      ),
    )
    return
  }

  if (asked.includes('headline')) {
    if (mode === 'thorough') {
      yield* last(
        think(
          'The essay is quiet and specific: a city learning to see in fog. A headline should promise that, not a weather report. Short words, one image each.',
          2,
          parts,
          signal,
        ),
      )
    }
    yield* last(
      stream(
        [
          { kind: 'heading', text: 'Three headlines for the fog essay' },
          {
            kind: 'list',
            items: [
              'A field guide to fog. Plain, and it tells readers what they get.',
              'The city, half seen. Leans on the photographs; best for the cover line.',
              'What the fog keeps. The most literary; works inside, over the opening spread.',
            ],
          },
          { kind: 'quote', text: 'My pick for the cover: The city, half seen.' },
        ],
        parts,
        signal,
      ),
    )
    return
  }

  if (asked.includes('archive') || asked.includes('search')) {
    const query = 'winter'
    parts = [{ type: 'search', query, running: true }]
    yield parts
    try {
      await wait(900, signal)
    } catch (error) {
      parts = [{ type: 'search', query, running: false, stopped: true }]
      yield parts
      throw error
    }
    parts = [{ type: 'search', query, running: false }]
    yield parts
    yield* last(
      stream(
        [
          { kind: 'paragraph', text: 'Three winter stories stand out in the archive:' },
          {
            kind: 'table',
            head: ['Issue', 'Story', 'Pages'],
            rows: [
              ['Issue 4', 'The last ferry', '6–13'],
              ['Issue 7', 'Snow on the presses', '18–23'],
              ['Issue 10', 'Night buses, night people', '30–37'],
            ],
          },
          { kind: 'paragraph', text: 'Issue 7 is the closest match for the fog essay: same desk, same season.' },
        ],
        parts,
        signal,
      ),
    )
    parts = [
      ...parts,
      {
        type: 'sources',
        items: [
          { title: 'The last ferry', detail: 'Issue 4 · Winter 2023' },
          { title: 'Snow on the presses', detail: 'Issue 7 · Winter 2024' },
          { title: 'Night buses, night people', detail: 'Issue 10 · Winter 2025' },
        ],
      },
    ]
    yield parts
    return
  }

  if (asked.includes('true') || asked.includes('fact') || asked.includes('1964')) {
    yield* last(
      think(
        'The archive has the transport board’s timetable from March 1965 with route N1, and a letter in Issue 2 that dates the first night bus to that spring. Nothing from 1964.',
        3,
        parts,
        signal,
      ),
    )
    yield* last(
      stream(
        [
          { kind: 'paragraph', text: 'Not quite. The first night bus ran in spring 1965, not 1964.' },
          {
            kind: 'paragraph',
            text: 'The transport board’s March 1965 timetable is the earliest to list route N1. Change the line on page 14 to “since 1965”, or cut the year.',
          },
        ],
        parts,
        signal,
      ),
    )
    return
  }

  if (asked.includes('cover') || asked.includes('shoot') || asked.includes('plan')) {
    yield* last(stream([{ kind: 'paragraph', text: 'Happy to. Two questions first.' }], parts, signal))
    parts = [...parts, { type: 'question', id: `q-${Date.now()}`, questions: coverQuestions }]
    yield parts
    return
  }

  if (mode === 'thorough') {
    yield* last(
      think(
        'This isn’t one of the scripted requests, so say what the block is and how to connect a model.',
        1,
        parts,
        signal,
      ),
    )
  }
  yield* last(
    stream(
      [
        { kind: 'paragraph', text: 'This chat is a block with scripted replies, so it runs without a model.' },
        {
          kind: 'paragraph',
          text: 'Try one of the suggestions, or connect a model: replace respond() in responder.ts with a call to your own route.',
        },
      ],
      parts,
      signal,
    ),
  )
}

/** A reply as plain text, for Copy. */
function plainText(parts: Part[]) {
  return parts
    .flatMap((part) => (part.type === 'text' ? part.blocks : []))
    .map((block) =>
      block.kind === 'list'
        ? block.items.map((item) => `- ${item}`).join('\n')
        : block.kind === 'table'
          ? [block.head, ...block.rows].map((row) => row.join(' | ')).join('\n')
          : block.text,
    )
    .join('\n\n')
}

export { coverQuestions, plainText, respond, suggestions }
export type { Answer, Mode, Part, Question, TextBlock }
