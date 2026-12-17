import type { CompanyId, ShiftKind, Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

type Slot = 'lunch' | 'dinner'

/** Why a person can be on call: under 25 until a day, over 55, or a job of the 1923 table (dining room service). */
type OnCallReason = { kind: 'young'; until: string } | { kind: 'senior' } | { kind: 'table' }

type OnCallContract = {
  workerId: string
  reason: OnCallReason
  /** The days and services the contract lets the restaurant call the person for. */
  windows: Text
  /** The same in a few words, for a phone. */
  short: Text
}

/** A shift saved to reuse on a draft: its hours, how many times it was used, the colour of its kind. */
type SavedShift = { id: string; name: Text; kind: ShiftKind | 'late-close'; hours: string; used: number }
/** A week saved as a pattern: which days, which services, how many people. */
type SavedWeek = { id: string; name: Text; detail: Text; people: number }

type ShiftPlan = {
  companyId: CompanyId
  /** The week's id, as the inbox and the publishing name it: its first open day. */
  week: string
  /** The Monday the week's columns start on; the restaurant is closed on Mondays. */
  from: string
  /** When the agent asked the on-call staff, reminded them, and when the answers close. */
  asked: string[]
  closesAt: string
  /** Each on-call person's answer: when it came, or none yet. */
  answers: { workerId: string; at?: string }[]
  onCall: OnCallContract[]
  /** Covers expected each day of the week, from Tuesday, lunch and dinner. */
  forecast: Record<string, Record<Slot, number>>
  /** Where the forecast comes from. */
  sources: { reservations: number; lastYear: number; groupDinners: { count: number; days: string[] } }
  /** The shifts agent's draft, a row a person, Monday to Sunday; on-call staff only where they said they can. */
  draft: { preparedAt: string; confidence: number; rows: Record<string, (ShiftKind | null)[]> }
  /** The one change the agent proposes on the draft: a person from a service with too many to one with too few. */
  suggestion: { id: string; workerId: string; from: { date: string; slot: Slot }; to: { date: string; slot: Slot }; confidence: number }
  /** What the week may cost, set by the dining room manager. */
  budget: number
  /** The covers a person in the dining room can serve: the right range. */
  coversPerPerson: [number, number]
  library: { shifts: SavedShift[]; weeks: SavedWeek[] }
}

const L = 'lunch' as const
const D = 'dinner' as const
const S = 'split' as const
const _ = null

const shiftPlans: ShiftPlan[] = [
  {
    companyId: 'sette-archi',
    week: '2026-12-01',
    from: '2026-11-30',
    asked: ['2026-11-28T09:00:00+01:00', '2026-11-28T13:00:00+01:00'],
    closesAt: '2026-11-28T15:00:00+01:00',
    answers: [
      { workerId: 'sette-archi-nicola-fabbri', at: '2026-11-27T19:12:00+01:00' },
      { workerId: 'sette-archi-elena-ferraresi', at: '2026-11-27T21:40:00+01:00' },
      { workerId: 'sette-archi-irene-cavazza', at: '2026-11-28T10:05:00+01:00' },
      { workerId: 'sette-archi-tommaso-grandi', at: '2026-11-25T18:30:00+01:00' },
      { workerId: 'sette-archi-marta-pasini' },
    ],
    onCall: [
      { workerId: 'sette-archi-nicola-fabbri', reason: { kind: 'young', until: '2028-05-09' }, windows: t('Wed–Sun, evenings and weekends', 'Mer–dom, sera e weekend'), short: t('age · no obligation', 'età · senza obbligo') },
      { workerId: 'sette-archi-elena-ferraresi', reason: { kind: 'senior' }, windows: t('Tue–Sun, lunch and Fri evening', 'Mar–dom, pranzo e ven sera'), short: t('age · with obligation', 'età · con obbligo') },
      { workerId: 'sette-archi-irene-cavazza', reason: { kind: 'table' }, windows: t('Tue–Sun', 'Mar–dom'), short: t('table · no obligation', 'tabella · senza obbligo') },
      { workerId: 'sette-archi-tommaso-grandi', reason: { kind: 'table' }, windows: t('Tue–Sun, evenings and weekends', 'Mar–dom, sera e weekend'), short: t('table · no obligation', 'tabella · senza obbligo') },
      { workerId: 'sette-archi-marta-pasini', reason: { kind: 'young', until: '2030-07-22' }, windows: t('Sat–Sun', 'Sab–dom'), short: t('age · no obligation', 'età · senza obbligo') },
    ],
    forecast: {
      '2026-12-01': { lunch: 28, dinner: 34 },
      '2026-12-02': { lunch: 22, dinner: 40 },
      '2026-12-03': { lunch: 30, dinner: 46 },
      '2026-12-04': { lunch: 34, dinner: 78 },
      '2026-12-05': { lunch: 52, dinner: 96 },
      '2026-12-06': { lunch: 88, dinner: 44 },
    },
    sources: { reservations: 212, lastYear: 0.15, groupDinners: { count: 3, days: ['2026-12-04', '2026-12-05'] } },
    draft: {
      preparedAt: '2026-11-28T15:04:00+01:00',
      confidence: 0.89,
      rows: {
        //                                  Mon Tue Wed Thu Fri Sat Sun
        'sette-archi-matteo-rinaldi': /*  */ [_, S, S, D, S, S, _],
        'sette-archi-anna-zanetti': /*    */ [_, _, S, S, S, S, L],
        'sette-archi-pietro-galli': /*    */ [_, S, D, S, _, S, S],
        'sette-archi-sofia-monti': /*     */ [_, L, _, L, S, S, L],
        'sette-archi-lucia-bertelli': /*  */ [_, D, L, _, D, S, S],
        'sette-archi-kevin-osei': /*      */ [_, D, D, D, S, S, _],
        'sette-archi-laura-venturi': /*   */ [_, S, D, S, S, _, S],
        'sette-archi-giada-rossi': /*     */ [_, L, S, _, S, S, L],
        'sette-archi-samuele-neri': /*    */ [_, D, S, D, S, S, D],
        // On call: only on the services they said they can do (people-data.ts, availability).
        'sette-archi-nicola-fabbri': /*   */ [_, D, D, S, S, _, _],
        'sette-archi-elena-ferraresi': /* */ [_, L, L, _, L, _, _],
        'sette-archi-irene-cavazza': /*   */ [_, _, _, _, L, _, D],
        'sette-archi-tommaso-grandi': /*  */ [_, _, _, D, D, D, L],
        'sette-archi-marta-pasini': /*    */ [_, _, _, _, _, _, _],
      },
    },
    suggestion: { id: 'move-sette-archi-elena', workerId: 'sette-archi-elena-ferraresi', from: { date: '2026-12-02', slot: 'lunch' }, to: { date: '2026-12-05', slot: 'lunch' }, confidence: 0.84 },
    // Set on November's hourly costs: the week's people at their pay, Sundays and a little overtime.
    budget: 7600,
    coversPerPerson: [12, 18],
    library: {
      shifts: [
        { id: 'saved-dinner', name: t('Dinner', 'Cena'), kind: 'dinner', hours: '18:30–23:30', used: 31 },
        { id: 'saved-lunch', name: t('Lunch', 'Pranzo'), kind: 'lunch', hours: '11:30–15:00', used: 28 },
        { id: 'saved-split', name: t('Split', 'Spezzato'), kind: 'split', hours: '11:30–15:00 · 18:30–23:30', used: 12 },
        { id: 'saved-late', name: t('Late close', 'Chiusura tardi'), kind: 'late-close', hours: '17:00–01:00', used: 6 },
      ],
      weeks: [{ id: 'saved-short-weekend', name: t('Short weekend', 'Weekend ridotto'), detail: t('Sat and Sun, dinner only', 'sab e dom, solo cena'), people: 8 }],
    },
  },
]

/** How a department counts the clock-ins: rounding, the tolerance on lateness, the break, overtime and night work. */
type AttendanceRules = {
  companyId: CompanyId
  departmentId: string
  /** Minutes an entry and an exit are rounded to; 0 is to the minute. */
  roundIn: number
  roundOut: number
  lateTolerance: number
  /** The break a shift over six hours must hold, clocked. */
  breakMinutes: number
  overtimeOnlyIfAuthorised: boolean
  /** Night work from midnight: the dining room closes at 23:30, the kitchen at 23:00. */
  nightFromMidnight: boolean
}

const attendanceRules: AttendanceRules[] = [
  { companyId: 'sette-archi', departmentId: 'kitchen', roundIn: 0, roundOut: 0, lateTolerance: 5, breakMinutes: 10, overtimeOnlyIfAuthorised: true, nightFromMidnight: false },
  { companyId: 'sette-archi', departmentId: 'dining', roundIn: 0, roundOut: 0, lateTolerance: 5, breakMinutes: 10, overtimeOnlyIfAuthorised: true, nightFromMidnight: false },
]

/**
 * A clock-in the dataset's days don't hold: Irene Cavazza came to Saturday's lunch on 28 November without a call
 * (the anomaly the attendance agent found that night), and clocked in with the code at the door.
 */
const extraPunches = [{ workerId: 'sette-archi-irene-cavazza', date: '2026-11-28', at: '11:31', direction: 'in' as const, source: 'qr' as const }]

/** The authorisation for the clock-in methods and the notice the staff signed, by company. */
const clockAuthorisations: Partial<Record<CompanyId, { by: Text; on: string; methods: Text }>> = {
  'sette-archi': { by: t('the Labour Inspectorate', 'l’Ispettorato del lavoro'), on: '2026-03-12', methods: t('QR code, badge and app', 'QR, badge e app') },
  lumen: { by: t('the union agreement', 'l’accordo sindacale'), on: '2025-05-14', methods: t('badges and turnstiles', 'badge e tornelli') },
}

/** Remote work by individual agreement (L. 81/2017): days a week and the most in a month, by company. */
const remoteWork: Partial<Record<CompanyId, { perWeek: number; perMonth: number; payrollDay: string }>> = {
  faro: { perWeek: 2, perMonth: 8, payrollDay: '2026-11-30' },
}

export { attendanceRules, clockAuthorisations, extraPunches, remoteWork, shiftPlans }
export type { AttendanceRules, OnCallContract, OnCallReason, SavedShift, SavedWeek, ShiftPlan, Slot }
