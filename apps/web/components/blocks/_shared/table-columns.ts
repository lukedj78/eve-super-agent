import type { IconName } from '@eve-super-agent/ui/components/icon'
import type { BlockLang } from './block-lang'

/** `default` is an outlined badge, `muted` a filled grey one (a state that asks nothing: in the payslips). */
type ColumnTone = 'default' | 'muted' | 'success' | 'warning' | 'danger' | 'info' | 'violet'

/** A person: the name, a line under it (role, department), the initials for the avatar; `plain`: names in words, no avatar (a group). */
/** `nowrap`: the name keeps to one line, as a short column of names does on the board (R9's heads). */
type PersonValue = {
  name: string
  detail?: string
  initials?: string
  plain?: boolean
  nowrap?: boolean
  /** `row`, `xs` or `2xs`: a smaller portrait (28, 24 or 20px), as a dense table of cases draws it (board F0). */
  avatar?: 'row' | 'sm' | '2xs'
  /** The name in the body's weight: the person who decides, beside the case's own person (board F0). */
  quiet?: boolean
  /** The line under the name on one line, cut with an ellipsis at 196px (a long department on board F0). */
  clip?: boolean
  /** An agent's square mark instead of a person's disc (`super`: the Super agent's, filled, its sparkle). */
  mark?: 'agent' | 'super'
}
/** Text, with a line under it when the row needs one; `icon` before it and `strong` for a row's own name (a document). */
/** `badge` under the words (how an expense was paid); `detailTone` colours the line under them ("recovered"); `nowrap` keeps a short cell on its lines in a table that wraps. */
/** `detailIcon` before the line under the words (a lock: a rule set by law). */
type TextValue = string | { text: string; detail?: string; icon?: IconName; strong?: boolean; badge?: { label: string; tone?: ColumnTone }; detailTone?: 'success' | 'warning' | 'danger'; nowrap?: boolean; detailIcon?: IconName; /** The words in the quiet colour: what a row leaves out ("never reads: pay, health"). */ muted?: boolean; /** Code: in the monospace face at a small size (a command, a tool's name). */ mono?: boolean; /** The words in a tone's colour: a figure that is the news (a margin under plan, a loss). */ tone?: 'success' | 'warning' | 'danger'; /** Several names one under another (an MCP server's tools); `text` is what they say together, for sorting and search. */ lines?: string[]; /** One line each for the words and the line under them, cut with an ellipsis; the whole words in a tooltip (a long title in an archive). */ truncate?: boolean; /** At the caption size: a dense table's quiet column (who watches an agent). */ small?: boolean }
/**
 * A state, always in words: the tone only underlines it. `plain` writes the ordinary state as text, no badge; `dot`
 * draws it as a soft chip with a dot of its tone (a deadline: past, close, later), the words in the text's colour.
 */
type StatusValue = { label: string; tone?: ColumnTone; plain?: boolean; dot?: boolean; detail?: string; /** With `dot`: the whole cell tinted with the tone, edge to edge, on one line (a deadline's cell on board F0). */ fill?: boolean }
/** How far something has gone toward its limit, with the words a reader sees beside the bar; `max: 0` is no limit, its words alone. */
type MeterValue = { value: number; max: number; text: string; tone?: 'default' | 'success' | 'warning' | 'danger'; /** The bar's name when `text` is empty (the figure is in a column of its own). */ label?: string; /** The figure beside the bar, on one line, instead of over it. */ inline?: boolean; /** A figure at the bar's end, the words over it ('Onboarding' over the bar, '6 of 7' beside it). */ figure?: string }
/** Who did the work: an agent with its confidence and the check, or a person. */
/** `prefix` and `plain` say a person in a line of text, no avatar: "Uploaded by Chiara Rota". */
type AttributionValue = { kind: 'agent' | 'person'; name: string; initials: string; confidence?: number; verified?: boolean; prefix?: string; plain?: boolean; /** The mark, the bar and the percentage, the name in the mark's tooltip: a narrow column. */ mini?: boolean }
type SwitchValue = { checked: boolean; disabled?: boolean }
/** A choice made in the row: the value, the options, and what stands instead of the Select when it can't be changed (a lock and its words). */
/** `fixed.badge`: the fixed words as a quiet badge (an agent off); `wide`: the Select as wide as its longest choice. */
type SelectValue = { value: string; options: { value: string; label: string }[]; fixed?: { label: string; icon?: IconName; badge?: boolean }; wide?: boolean }
/** Short labels one beside another, each with its tone: what a row rests on (an agent's legal bases). */
type TagsValue = { label: string; tone?: ColumnTone }[]

type Base = {
  /** Unique in the table; it names the column for sorting and for an agent. */
  key: string
  label: string
  /** `end` lines a column of words up with the amounts beside it ("8% of sales" under "€3,100.00"). */
  align?: 'end'
  /** The head stays empty on screen, its label said to a reader only: a column of bars beside the figure it draws. */
  hideLabel?: boolean
}

type TableColumn<Row> = Base &
  (
    /** `open`: the person opens their record (the name is a button, `name` its whole name for an agent). */
    | { type: 'person'; value: (row: Row) => PersonValue | null; open?: { name: (row: Row) => string; onPress: (row: Row) => void } }
    /** `open`: the row opens its record (a project): the words are the button, `name` its whole name for an agent. */
    | { type: 'text'; value: (row: Row) => TextValue | null; open?: { name: (row: Row) => string; onPress: (row: Row) => void } }
    | { type: 'number'; value: (row: Row) => number | null; unit?: string; digits?: number; total?: boolean }
    | { type: 'money'; value: (row: Row) => number | null; total?: boolean; detail?: (row: Row) => string | undefined }
    | { type: 'date'; value: (row: Row) => string | null; detail?: (row: Row) => string | undefined }
    | { type: 'status'; value: (row: Row) => StatusValue | null }
    | { type: 'meter'; value: (row: Row) => MeterValue | null }
    | { type: 'attribution'; value: (row: Row) => AttributionValue | null }
    | { type: 'switch'; value: (row: Row) => SwitchValue | null; onChange: (row: Row, checked: boolean) => void }
    | { type: 'select'; value: (row: Row) => SelectValue | null; onChange: (row: Row, value: string) => void }
    | { type: 'tags'; value: (row: Row) => TagsValue | null }
    /** `link`: a way to another page drawn as a link (a month's summary), `name` its whole name for an agent. */
    | {
        type: 'action'
        value: (row: Row) => string | null
        onPress: (row: Row) => void
        link?: boolean
        name?: (row: Row) => string
        /** What the person approves when an agent presses it: a booking, a payment. */
        confirm?: (row: Row) => string | undefined
        /** An icon before a link (a link to the people it is for). */
        icon?: IconName
        /** A line under a link, and a second link at its end ("Sergio Valli, Fabio Cortesi · Courses to do"). */
        detail?: (row: Row) => string | undefined
        detailLink?: { label: string; name: (row: Row) => string; onPress: (row: Row) => void }
        /** The words when the row has no action ("No one to enrol now"). */
        fallback?: (row: Row) => string | undefined
        /** Drawn as its icon alone, a quiet square button (a row's Edit), its label and the row's name said to a reader. */
        iconOnly?: boolean
      }
  )

type ColumnType = TableColumn<unknown>['type']

const numericTypes: ColumnType[] = ['number', 'money']
const isNumeric = (column: { type: ColumnType; align?: 'end' }) => numericTypes.includes(column.type) || column.align === 'end'

/** The words the cells add, in both languages. */
const columnWords = {
  en: {
    empty: 'None',
    confidence: (name: string) => `${name}’s confidence`,
    verified: 'Checked',
    toCheck: 'To check',
    total: 'Total',
  },
  it: {
    empty: 'Nessuno',
    confidence: (name: string) => `Affidabilità di ${name}`,
    verified: 'Verificato',
    toCheck: 'Da verificare',
    total: 'Totale',
  },
} satisfies Record<BlockLang, unknown>

const localeOf = (lang: BlockLang) => (lang === 'it' ? 'it-IT' : 'en-GB')

/** Amounts, numbers and days as a reader of the language writes them. */
function formatsIn(lang: BlockLang) {
  const locale = localeOf(lang)
  // Italian groups thousands from 10.000 on by default; a table groups every amount, so 3.100 € lines up with 24.000 €.
  const euros = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', useGrouping: 'always' })
  const whole = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' })
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const dayYear = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return {
    euros: (amount: number) => euros.format(amount),
    /** "€3,100" for an agreed fee or a limit, where the cents say nothing. */
    wholeEuros: (amount: number) => whole.format(amount),
    number: (value: number, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits, useGrouping: 'always' }).format(value),
    /** "28 Nov" this year, "2 Mar 2027" another year. */
    date: (iso: string) => {
      const at = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
      return (iso.startsWith('2026') ? day : dayYear).format(at)
    },
  }
}

/** What a column sorts by: the name, the number, the day. */
function sortValueOf<Row>(column: TableColumn<Row>, row: Row): string | number {
  switch (column.type) {
    case 'person':
      return column.value(row)?.name ?? ''
    case 'text': {
      const value = column.value(row)
      return typeof value === 'string' ? value : (value?.text ?? '')
    }
    case 'number':
    case 'money':
      return column.value(row) ?? Number.NEGATIVE_INFINITY
    case 'date':
      return column.value(row) ?? ''
    case 'status':
      return column.value(row)?.label ?? ''
    case 'meter': {
      const value = column.value(row)
      return value ? value.value / value.max : -1
    }
    case 'attribution':
      return column.value(row)?.name ?? ''
    case 'switch':
      return column.value(row)?.checked ? 1 : 0
    case 'select': {
      const value = column.value(row)
      return value?.fixed?.label ?? value?.options.find((one) => one.value === value.value)?.label ?? ''
    }
    case 'tags':
      return column.value(row)?.map((tag) => tag.label).join(' ') ?? ''
    case 'action':
      return ''
  }
}

/** The plain words of a cell, for search and for an agent reading the row. */
function textOf<Row>(column: TableColumn<Row>, row: Row, lang: BlockLang): string {
  const f = formatsIn(lang)
  switch (column.type) {
    case 'person': {
      const value = column.value(row)
      return value ? [value.name, value.detail].filter(Boolean).join(' ') : ''
    }
    case 'text': {
      const value = column.value(row)
      return typeof value === 'string' ? value : value ? [value.text, value.detail].filter(Boolean).join(' ') : ''
    }
    case 'number': {
      const value = column.value(row)
      return value === null ? '' : `${f.number(value, column.digits)}${column.unit ? ` ${column.unit}` : ''}`
    }
    case 'money': {
      const value = column.value(row)
      return value === null ? '' : f.euros(value)
    }
    case 'date': {
      const value = column.value(row)
      return value ? f.date(value) : ''
    }
    case 'status': {
      const value = column.value(row)
      return value ? [value.label, value.detail].filter(Boolean).join(' ') : ''
    }
    case 'meter':
      return column.value(row)?.text ?? ''
    case 'attribution':
      return column.value(row)?.name ?? ''
    case 'select': {
      const value = column.value(row)
      return value?.fixed?.label ?? value?.options.find((one) => one.value === value.value)?.label ?? ''
    }
    case 'tags':
      return column.value(row)?.map((tag) => tag.label).join(' ') ?? ''
    case 'switch':
    case 'action':
      return ''
  }
}

/** The sum of a number or money column marked `total`, over the rows given. */
function totalOf<Row>(column: TableColumn<Row>, rows: Row[]): number | null {
  if ((column.type !== 'number' && column.type !== 'money') || !column.total) return null
  return Math.round(rows.reduce((sum, row) => sum + (column.value(row) ?? 0), 0) * 100) / 100
}

/** Two letters for an avatar: "Davide Locatelli" → "DL". */
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

/** An agent's mark from its name, as the artboards draw it: «Agente presenze» → "Pr", «Super agente» → "Su". */
const agentInitialsOf = (name: string) => {
  const words = name.split(/\s+/).filter((word) => !/^(agente|agent)$/i.test(word))
  const word = words[0] ?? name
  return word.slice(0, 1).toUpperCase() + word.slice(1, 2).toLowerCase()
}

export { agentInitialsOf, columnWords, formatsIn, initialsOf, isNumeric, localeOf, sortValueOf, textOf, totalOf }
export type { SelectValue, TagsValue, AttributionValue, ColumnTone, ColumnType, MeterValue, PersonValue, StatusValue, SwitchValue, TableColumn, TextValue }
