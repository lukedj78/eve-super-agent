import type { CompanyId, Worker } from './people-data'

/** Where a person stands in the cycle: self-assessment handed in, still to hand in, or outside this cycle. */
type ReviewState = 'delivered' | 'pending' | 'out'

type PersonReview = {
  workerId: string
  state: ReviewState
  /** Goals reached of the person's goals; none outside the cycle. */
  goals?: { done: number; total: number }
  /** The day the self-assessment came in. */
  deliveredOn?: string
  /** The interview: its day and time and whether it is confirmed, brought forward, or still to set. */
  interview?: { at: string; status: 'to-confirm' | 'confirmed' | 'early' }
  /** Why a person is outside the cycle: leaving, starting after it, on call. */
  out?: { reason: 'leaving' | 'starting' | 'on-call'; on?: string }
}

type ReviewCycle = {
  year: number
  approvedBy: string
  approvedOn: string
  rsuOn: string
  disclosureOn: string
  disclosedTo: number
  /** The five phases' dates, ISO. */
  phases: { goals: [string, string]; self: [string, string]; manager: [string, string]; talk: [string, string]; close: string }
  /** The day the self-assessments are due, and the reminder the agent sends the day after today. */
  selfDue: string
  reminderAt: string
  /** Goals by department, reached of all; in progress and missed for the whole company. */
  goals: { departmentId: string; done: number; total: number }[]
  inProgress: number
  missed: number
  /** Interviews proposed so far. */
  proposed: number
  /** How sure the reviews agent is of the counts, read from the self-assessments handed in. */
  confidence: number
  goalsConfidence: number
}

const lumenCycle: ReviewCycle = {
  year: 2026,
  approvedBy: 'lumen-andrea-ferri',
  approvedOn: '2026-10-20',
  rsuOn: '2026-10-28',
  disclosureOn: '2026-11-02',
  disclosedTo: 39,
  phases: { goals: ['2026-01-01', '2026-02-28'], self: ['2026-11-09', '2026-11-30'], manager: ['2026-12-01', '2026-12-11'], talk: ['2026-12-14', '2026-12-18'], close: '2026-12-23' },
  selfDue: '2026-11-30',
  reminderAt: '2026-11-29T09:00:00+01:00',
  goals: [
    { departmentId: 'assembly', done: 37, total: 54 },
    { departmentId: 'machining', done: 26, total: 42 },
    { departmentId: 'warehouse', done: 15, total: 24 },
    { departmentId: 'quality', done: 14, total: 20 },
    { departmentId: 'offices', done: 16, total: 24 },
  ],
  inProgress: 41,
  missed: 15,
  proposed: 22,
  confidence: 0.98,
  goalsConfidence: 0.94,
}

/** The people the board names, as it draws them; the others follow from their place in the list. */
const named: Record<string, Omit<PersonReview, 'workerId'>> = {
  'lumen-davide-locatelli': { state: 'delivered', goals: { done: 3, total: 4 }, deliveredOn: '2026-11-24', interview: { at: '2026-12-14T09:00', status: 'to-confirm' } },
  'lumen-elisa-brembilla': { state: 'delivered', goals: { done: 4, total: 4 }, deliveredOn: '2026-11-20', interview: { at: '2026-12-15T10:30', status: 'confirmed' } },
  'lumen-luca-pesenti': { state: 'pending', goals: { done: 2, total: 3 } },
  'lumen-matteo-gritti': { state: 'delivered', goals: { done: 2, total: 3 }, deliveredOn: '2026-11-26', interview: { at: '2026-12-11T14:00', status: 'early' } },
  'lumen-paola-vitali': { state: 'delivered', goals: { done: 3, total: 3 }, deliveredOn: '2026-11-18', interview: { at: '2026-12-16T11:00', status: 'to-confirm' } },
  'lumen-marco-riva': { state: 'pending', goals: { done: 3, total: 4 } },
  'lumen-giorgio-mazzoleni': { state: 'out', out: { reason: 'leaving', on: '2026-11-30' } },
  'lumen-sara-colombo': { state: 'out', out: { reason: 'starting', on: '2026-12-01' } },
  'lumen-mirko-bonfanti': { state: 'out', out: { reason: 'on-call' } },
}

/** The six more who still owe their self-assessment, beside Luca Pesenti and Marco Riva. */
const pending = new Set(['lumen-stefano-pozzi', 'lumen-cristian-mazzola', 'lumen-gianluca-zanchi', 'lumen-omar-ghisleni', 'lumen-chiara-pirola', 'lumen-riccardo-zanoli'])

const cycles: Partial<Record<CompanyId, ReviewCycle>> = { lumen: lumenCycle }

/** The board's order first (the people it names), then the rest as the company lists them. */
function reviewsOf(companyId: CompanyId, people: Worker[], ownerId: string): PersonReview[] {
  if (!cycles[companyId]) return []
  const listed = people.filter((worker) => worker.kind === 'employee' && worker.id !== ownerId)
  const order = Object.keys(named)
  const sorted = [...listed].sort((a, b) => {
    const x = order.indexOf(a.id)
    const y = order.indexOf(b.id)
    return (x < 0 ? order.length : x) - (y < 0 ? order.length : y)
  })
  return sorted.map((worker, index) => {
    const known = named[worker.id]
    if (known) return { workerId: worker.id, ...known }
    const total = 3 + (index % 2)
    const goals = { done: Math.max(1, total - (index % 3)), total }
    if (pending.has(worker.id)) return { workerId: worker.id, state: 'pending', goals }
    // Handed in over the three weeks, the interviews proposed in the week of 14 December.
    const day = 10 + (index % 17)
    const talk = 14 + (index % 5)
    return {
      workerId: worker.id,
      state: 'delivered',
      goals,
      deliveredOn: `2026-11-${String(day).padStart(2, '0')}`,
      interview: index % 4 === 0 ? undefined : { at: `2026-12-${talk}T${index % 2 ? '09:00' : '14:30'}`, status: index % 3 === 0 ? 'confirmed' : 'to-confirm' },
    }
  })
}

export { cycles as reviewCycles, reviewsOf }
export type { PersonReview, ReviewCycle, ReviewState }
