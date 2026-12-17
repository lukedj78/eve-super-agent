import type { CompanyId } from './people-data'

type StaffBudget = {
  companyId: CompanyId
  year: number
  /** The staff cost the year may reach, contributions, severance pay and the thirteenth included. */
  budget: number
  /** What the months before the dataset's payroll cost the company, as their runs closed; none for a year ahead. */
  costBefore?: number
  /** The staff cost of the months just before People's payroll, one by one ("2026-08"), for the six-month view. */
  costByMonth?: Record<string, number>
  /** What left the bank account for the staff in those months and the ones after, by the day the bank debited it. */
  cashByMonth?: Record<string, number>
}

const staffBudgets: StaffBudget[] = [
  { companyId: 'lumen', year: 2026, budget: 1_920_000, costBefore: 1_124_000, costByMonth: { '2026-06': 148_200, '2026-07': 156_400, '2026-08': 151_900 }, cashByMonth: { '2026-06': 139_800, '2026-07': 161_300, '2026-08': 144_500, '2026-09': 158_700, '2026-10': 150_900, '2026-11': 163_400 } },
  { companyId: 'lumen', year: 2027, budget: 2_200_000 },
  { companyId: 'faro', year: 2026, budget: 1_080_000, costBefore: 640_000 },
  { companyId: 'faro', year: 2027, budget: 1_150_000 },
]

const staffBudgetOf = (companyId: CompanyId, year: number) => staffBudgets.find((one) => one.companyId === companyId && one.year === year)

export { staffBudgetOf, staffBudgets }
export type { StaffBudget }
