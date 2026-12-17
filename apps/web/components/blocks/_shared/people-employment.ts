import { ccnls, workerOf, type Worker } from './people-data'

/** What a change of contract changes (artboard R2v's types). */
type ContractChangeKind = 'raise' | 'hours' | 'extension' | 'conversion' | 'duties' | 'site' | 'level'

/** A change of contract with a signed agreement: what changes from when, the agreement, and who signs it. */
type ContractChange = {
  id: string
  workerId: string
  kind: ContractChangeKind
  /** The day it takes effect. */
  effectiveOn: string
  /** The new share of full time and the hours it works: "8:00–14:00" Monday to Friday, horizontal. */
  partTime: number
  pattern: 'horizontal' | 'vertical' | 'mixed'
  hours: { from: string; to: string; days: 'mon-fri' }
  /** The agreement's template, its version, and who approved it (the company's labour consultant). */
  template: { name: { en: string; it: string }; version: number; approvedOn: string }
  /** Who signs, in order: the person first, then the owner. */
  signers: string[]
  /** The checks the verification agent ran, all passed here. */
  confidence: { draft: number; checks: number }
  /** When both signed, if the demo starts after it. */
  signedOn?: string[]
}

/** Why an employment ends (artboard R2c's reasons). */
type ExitReason = 'resignation' | 'justified-dismissal' | 'just-cause' | 'term-end' | 'mutual'

/** An employment that ends: the reason, the dates, what the agents prepared and who decides. */
type EmploymentExit = {
  workerId: string
  reason: ExitReason
  /** The resignation sent online, and the day the 7 days to revoke it ran out. */
  sentOn: string
  confirmedOn: string
  /** The person who confirms the close (HR) and when the accounts close on the last day. */
  deciderId: string
  accountsCloseAt: string
  /** The company's devices the person still holds, and when they are collected. */
  devices: { count: number; what: { en: string; it: string }; pickup: string }
  /** How sure each agent is of its part. */
  confidence: { dates: number; cost: number; protections: number; steps: number }
}

const contractChanges: ContractChange[] = [
  {
    id: 'change-lumen-moretti-part-time',
    workerId: 'lumen-federica-moretti',
    kind: 'hours',
    effectiveOn: '2026-12-01',
    partTime: 0.75,
    pattern: 'horizontal',
    hours: { from: '08:00', to: '14:00', days: 'mon-fri' },
    template: { name: { en: 'Conversion to part-time', it: 'Trasformazione in part-time' }, version: 3, approvedOn: '2026-09-03' },
    signers: ['lumen-federica-moretti', 'lumen-andrea-ferri'],
    confidence: { draft: 0.94, checks: 0.99 },
  },
]

const exits: EmploymentExit[] = [
  {
    workerId: 'lumen-giorgio-mazzoleni',
    reason: 'resignation',
    sentOn: '2026-11-20',
    confirmedOn: '2026-11-27',
    deciderId: 'lumen-chiara-rota',
    accountsCloseAt: '18:00',
    devices: { count: 2, what: { en: 'Reader and badge', it: 'Lettore e badge' }, pickup: '2026-11-30T15:00:00+01:00' },
    confidence: { dates: 0.96, cost: 0.92, protections: 0.99, steps: 0.96 },
  },
]

/** A month's pay at full time: the CCNL's minimum for the level and the person's superminimo. */
function monthlyPayOf(worker: Worker) {
  if (worker.monthlyPay) return worker.monthlyPay
  const agreement = worker.ccnl ? ccnls[worker.ccnl] : undefined
  return (agreement?.levels[worker.level ?? ''] ?? 0) + worker.aboveMinimum
}

const cents = (value: number) => Math.round(value * 100) / 100

/**
 * What the last payslip pays on leaving, as the payroll agent estimates it: the severance pay set aside, the holiday
 * hours left (taken back when the person went over), and the shares of the 13th and 14th month since January.
 */
function exitCostOf(exit: EmploymentExit) {
  const worker = workerOf(exit.workerId)
  if (!worker) return undefined
  const agreement = worker.ccnl ? ccnls[worker.ccnl] : undefined
  const monthly = cents(monthlyPayOf(worker) * worker.partTime)
  const hourly = cents(monthly / (agreement?.divisor ?? 173))
  const months = Number(worker.endsOn?.slice(5, 7) ?? '12')
  const holiday = cents(worker.balances.holidayHours * hourly)
  const thirteenth = cents((monthly * months) / 12)
  const fourteenth = agreement?.months === 14 ? thirteenth : null
  return {
    monthly,
    hourly,
    months,
    holidayHours: worker.balances.holidayHours,
    tfr: worker.balances.tfr,
    holiday,
    thirteenth,
    fourteenth,
    total: cents(worker.balances.tfr + holiday + thirteenth + (fourteenth ?? 0)),
  }
}

/** The pay before and after a change: the yearly gross (RAL) on the CCNL's months, and the minimum it must stay over. */
function changePayOf(change: ContractChange) {
  const worker = workerOf(change.workerId)
  if (!worker) return undefined
  const agreement = worker.ccnl ? ccnls[worker.ccnl] : undefined
  const months = agreement?.months ?? 13
  const full = monthlyPayOf(worker)
  const after = cents(full * change.partTime)
  const minimum = cents((agreement?.levels[worker.level ?? ''] ?? 0) * change.partTime)
  return { months, before: { monthly: full, yearly: cents(full * months) }, after: { monthly: after, yearly: cents(after * months) }, minimum, weeklyHours: (agreement?.weeklyHours ?? 40) * change.partTime, fullHours: agreement?.weeklyHours ?? 40 }
}

export { changePayOf, contractChanges, exitCostOf, exits, monthlyPayOf }
export type { ContractChange, ContractChangeKind, EmploymentExit, ExitReason }
