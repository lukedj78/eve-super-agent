import type { PeopleApi, ShiftPlanState } from './people-api'
import type { ShiftKind } from './people-data'
import type { Slot } from './people-shifts'

/** Covers a person in the dining room serves: `many` people (under 8), `wide` (8–12), `right` (12–18), `few` people (over 18). */
type CoverageStatus = 'many' | 'wide' | 'right' | 'few'

type Service = { date: string; slot: Slot; covers: number; dining: number; kitchen: number; ratio: number; status: CoverageStatus }

const slotsOf = (shift: ShiftKind | null): Slot[] => (shift === 'split' ? ['lunch', 'dinner'] : shift === 'lunch' ? ['lunch'] : shift === 'dinner' ? ['dinner'] : [])

/** Every open service of the week, Tuesday lunch to Sunday dinner. */
function servicesOf(plan: ShiftPlanState): Service[] {
  const [low, high] = plan.coversPerPerson
  return plan.days.flatMap((date, index) => {
    const forecast = plan.forecast[date]
    if (!forecast) return []
    return (['lunch', 'dinner'] as const).map((slot) => {
      const at = plan.draft.rows.filter((row) => slotsOf(row.shifts[index] ?? null).includes(slot))
      const dining = at.filter((row) => row.departmentId === 'dining').length
      const kitchen = at.filter((row) => row.departmentId === 'kitchen').length
      const covers = forecast[slot]
      const ratio = dining ? covers / dining : Infinity
      const status: CoverageStatus = ratio > high ? 'few' : ratio >= low ? 'right' : ratio >= 8 ? 'wide' : 'many'
      return { date, slot, covers, dining, kitchen, ratio, status }
    })
  })
}

/** How far a service is from the right range: 0 inside it. */
const distance = (service: Service, [low, high]: [number, number]) => (service.ratio < low ? low - service.ratio : service.ratio > high ? service.ratio - high : 0)

/** One service a day, the one furthest from the right range: what a person looks at first. */
function servicesToSee(plan: ShiftPlanState) {
  const all = servicesOf(plan)
  return plan.days.flatMap((date) => {
    const day = all.filter((service) => service.date === date)
    if (!day.length) return []
    return [day.reduce((worst, service) => (distance(service, plan.coversPerPerson) > distance(worst, plan.coversPerPerson) ? service : worst))]
  })
}

/** What one person's week costs: their hours to 40 at their hourly cost, the rest as overtime at 130%, Sundays +10%. */
type WeekCost = { staff: number; onCall: number; sundays: number; overtime: number; total: number; called: number; regular: number; overtimeHours: { workerId: string; hours: number; cost: number }[] }

function weekCostOf(plan: ShiftPlanState, people: { id: string; contract: string }[], hourly: Map<string, number>): WeekCost {
  const hoursOf = (shift: ShiftKind | null) => (shift === 'lunch' ? 3.5 : shift === 'dinner' ? 5 : shift === 'split' ? 8.5 : 0)
  const sunday = plan.days.findIndex((date) => new Date(`${date}T12:00:00Z`).getUTCDay() === 0)
  let staff = 0
  let onCall = 0
  let sundays = 0
  let called = 0
  let regular = 0
  const overtimeHours: WeekCost['overtimeHours'] = []
  for (const row of plan.draft.rows) {
    const rate = hourly.get(row.workerId) ?? 0
    const intermittent = people.find((one) => one.id === row.workerId)?.contract === 'intermittent'
    const base = Math.min(row.hours, 40) * rate
    if (intermittent) {
      onCall += base
      if (row.hours > 0) called += 1
    } else {
      staff += base
      regular += 1
    }
    sundays += hoursOf(row.shifts[sunday] ?? null) * rate * 0.1
    if (row.hours > 40) overtimeHours.push({ workerId: row.workerId, hours: row.hours - 40, cost: (row.hours - 40) * rate * 1.3 })
  }
  const overtime = overtimeHours.reduce((sum, one) => sum + one.cost, 0)
  return { staff, onCall, sundays, overtime, total: staff + onCall + sundays + overtime, called, regular, overtimeHours }
}

/**
 * Each person's hourly cost to the company in November: the API's for the regular staff; for an on-call worker what
 * their payslip pays an hour with the employer's share on top, since the yearly figure spreads their few hours.
 */
async function hourlyRates(api: PeopleApi, plan: ShiftPlanState, people: { id: string; contract: string }[]) {
  const rates = await Promise.all(
    plan.draft.rows.map(async (row) => {
      if (people.find((one) => one.id === row.workerId)?.contract === 'intermittent') {
        const slip = await api.getPayslip(row.workerId, '2026-11')
        return [row.workerId, slip ? (slip.earnings.find((line) => line.code === 'hourly')?.rate ?? 0) * (slip.employerCost / slip.gross) : 0] as const
      }
      return [row.workerId, (await api.getHourlyCost(row.workerId, '2026-11'))?.real ?? 0] as const
    }),
  )
  return new Map(rates)
}

export { hourlyRates, servicesOf, servicesToSee, weekCostOf }
export type { CoverageStatus, Service, WeekCost }
