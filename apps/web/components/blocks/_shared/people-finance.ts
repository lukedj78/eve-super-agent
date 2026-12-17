import type { CompanyId, Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

type FinanceFacts = {
  companyId: CompanyId
  /** The bank balance read by the payments agent, and when. */
  cash: { balance: number; readAt: string }
  /** The supplementary pension funds of November: the funds, the members, the amount, the day it is due. */
  pension: { funds: Text; members: number; amount: number; due: string }
  /** December's thirteenth month as estimated by the payroll agent, and when it is paid. */
  thirteenth: { estimate: number; paidOn: string; ccnl: string }
  /** Who authorises the transfers, and the advisor's firm that files the F24. */
  authoriserId: string
  filerFirm: string
  /** The F24's transmission day, by the advisor's delegation. */
  f24SentOn: string
  /** What the salaries' account lets leave in a day: a single transfer above it is refused (B6-error). */
  bankDailyLimit?: number
  /** December's payroll as the payments agent expects it, before its run: the salaries and the F24, and their days (B7). */
  nextMonth?: { salaries: number; salariesOn: string; f24: number; f24On: string }
}

const financeFacts: FinanceFacts[] = [
  {
    companyId: 'lumen',
    cash: { balance: 286410.35, readAt: '2026-11-29T06:00:00+01:00' },
    pension: { funds: t('Cometa for 31 members and 2 open funds', 'Cometa per 31 iscritti e 2 fondi aperti'), members: 33, amount: 8214.6, due: '2026-12-16' },
    thirteenth: { estimate: 79400, paidOn: '2026-12-24', ccnl: 'C011' },
    authoriserId: 'lumen-andrea-ferri',
    filerFirm: 'Studio Marelli',
    f24SentOn: '2026-12-15',
    bankDailyLimit: 75000,
    // The 10th and the 16th of January fall on a Sunday and a Saturday: the next working days.
    nextMonth: { salaries: 82100, salariesOn: '2027-01-11', f24: 72900, f24On: '2027-01-18' },
  },
]

export { financeFacts }
export type { FinanceFacts }
