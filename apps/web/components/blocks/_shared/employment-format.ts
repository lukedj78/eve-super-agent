import type { BlockLang } from './block-lang'
import type { Worker } from './people-data'

const localeOf = (lang: BlockLang) => (lang === 'it' ? 'it-IT' : 'en-GB')
const at = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`)
const format = (lang: BlockLang, options: Intl.DateTimeFormatOptions) => (iso: string) => new Intl.DateTimeFormat(localeOf(lang), { ...options, timeZone: 'UTC' }).format(at(iso))

function employmentFormats(lang: BlockLang) {
  const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`
  return {
    /** "20/11". */
    day: dayMonth,
    /** "lunedì 30/11", "Monday 30/11". */
    weekday: (iso: string) => `${format(lang, { weekday: 'long' })(iso)} ${dayMonth(iso)}`,
    /** "lun 30/11", "Mon 30/11". */
    shortWeekday: (iso: string) => `${format(lang, { weekday: 'short' })(iso)} ${dayMonth(iso)}`,
    /** "1 dicembre 2026", "1 December 2026". */
    long: format(lang, { day: 'numeric', month: 'long', year: 'numeric' }),
    /** "martedì 1 dicembre 2026". */
    longWeekday: format(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    /** "2/5/2023". */
    full: (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}/${iso.slice(0, 4)}`,
    /** "15:00", from an ISO time. */
    time: (iso: string) => iso.slice(11, 16),
  }
}

const nameOf = (worker?: Pick<Worker, 'first' | 'last'>) => (worker ? `${worker.first} ${worker.last}` : '')
const initialsOfWorker = (worker?: Pick<Worker, 'first' | 'last'>) => (worker ? `${worker.first[0] ?? ''}${worker.last[0] ?? ''}` : '')

/** Whole years and months between two days: "10 anni e 4 mesi". */
function seniorityOf(from: string, to: string) {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number]
  const months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0)
  return { years: Math.floor(months / 12), months: months % 12 }
}

/** Days from one day to another. */
const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / 86400000)

export { daysBetween, employmentFormats, initialsOfWorker, nameOf, seniorityOf }
