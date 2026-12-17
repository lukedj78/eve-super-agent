import { cents, f24Of, payrollRunOf, payslipsOf, type CompanyId, type PayMonth, type Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

// --- The archive ------------------------------------------------------------------------------

type ArchiveDocument = 'lul' | 'transfers' | 'f24' | 'ledger' | 'sepa' | 'payslips'
type ArchiveStep = { by: { kind: 'agent'; agent: 'attendance' | 'payroll' | 'verification'; confidence: number } | { kind: 'person'; id: string; role: Text }; at: string; what: Text }

type ArchivedMonth = {
  month: string
  payslips: number
  gross: number
  net: number
  employerCost: number
  f24: number
  payDate: string
  f24PaidOn: string
  /** When the LUL was sealed with its time stamp. */
  sealedAt: string
  /** The sizes of the month's files, in MB. */
  sizes: Record<ArchiveDocument, number>
}

/** January to August 2026, closed before People: their totals as the previous software closed them. */
const archivedMonths: ArchivedMonth[] = [
  { month: '2026-01', payslips: 39, gross: 93692.4, net: 69168.1, employerCost: 131200, f24: 51988.8, payDate: '2026-02-10', f24PaidOn: '2026-02-16', sealedAt: '2026-03-02T09:48:00+01:00', sizes: { lul: 1.6, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 8.8 } },
  { month: '2026-02', payslips: 39, gross: 92688.7, net: 68431.5, employerCost: 129800, f24: 51433.9, payDate: '2026-03-10', f24PaidOn: '2026-03-16', sealedAt: '2026-04-01T10:12:00+02:00', sizes: { lul: 1.6, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 8.8 } },
  { month: '2026-03', payslips: 40, gross: 96121.2, net: 70968.4, employerCost: 134600, f24: 53337.2, payDate: '2026-04-10', f24PaidOn: '2026-04-16', sealedAt: '2026-05-04T09:31:00+02:00', sizes: { lul: 1.7, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.1 } },
  { month: '2026-04', payslips: 40, gross: 96478.9, net: 71232.6, employerCost: 135100, f24: 53537, payDate: '2026-05-11', f24PaidOn: '2026-05-18', sealedAt: '2026-06-01T10:05:00+02:00', sizes: { lul: 1.7, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.1 } },
  { month: '2026-05', payslips: 41, gross: 97690.1, net: 72118.8, employerCost: 136800, f24: 54208.4, payDate: '2026-06-10', f24PaidOn: '2026-06-16', sealedAt: '2026-07-01T09:54:00+02:00', sizes: { lul: 1.7, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.3 } },
  { month: '2026-06', payslips: 41, gross: 105833.6, net: 78127.9, employerCost: 148200, f24: 58725.3, payDate: '2026-07-10', f24PaidOn: '2026-07-16', sealedAt: '2026-08-03T10:20:00+02:00', sizes: { lul: 1.7, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.3 } },
  { month: '2026-07', payslips: 41, gross: 111688.2, net: 82463.4, employerCost: 156400, f24: 61977, payDate: '2026-08-10', f24PaidOn: '2026-08-17', sealedAt: '2026-09-01T09:42:00+02:00', sizes: { lul: 1.8, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.4 } },
  { month: '2026-08', payslips: 41, gross: 108481.5, net: 80088.7, employerCost: 151900, f24: 60195.8, payDate: '2026-09-10', f24PaidOn: '2026-09-16', sealedAt: '2026-10-01T10:02:00+02:00', sizes: { lul: 1.8, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.4 } },
]

/** Who approved what in a month People closed: the agents' work, the advisor's approval, the owner's payment. */
const archiveSteps: Record<string, { closedOn: string; steps: ArchiveStep[]; sealedAt: string; sizes: Record<ArchiveDocument, number>; differences: number; anomalies: { solved: number; asked: number } }> = {
  '2026-10': {
    closedOn: '2026-11-06',
    sealedAt: '2026-11-02T10:04:00+01:00',
    sizes: { lul: 1.8, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.6 },
    differences: 11,
    anomalies: { solved: 6, asked: 2 },
    steps: [
      { by: { kind: 'agent', agent: 'attendance', confidence: 0.96 }, at: '2026-10-23T06:10:00+02:00', what: t('Timesheet closed: 6 anomalies solved, 2 corrections asked of the people', 'Cartellino chiuso: 6 anomalie risolte, 2 correzioni chieste alle persone') },
      { by: { kind: 'agent', agent: 'payroll', confidence: 0.98 }, at: '2026-10-28T22:40:00+01:00', what: t('42 payslips calculated, 11 differences explained with their sources', '42 cedolini calcolati, 11 differenze spiegate con le fonti') },
      { by: { kind: 'agent', agent: 'verification', confidence: 0.97 }, at: '2026-10-29T07:05:00+01:00', what: t('Net pay, F24 and transfers checked again: right to the cent', 'Netti, F24 e distinta ricontrollati: tornano al centesimo') },
      { by: { kind: 'person', id: 'advisor', role: t('advisor', 'consulente') }, at: '2026-10-30T17:42:00+01:00', what: t('Approved the 42 payslips', 'Ha approvato i 42 cedolini') },
      { by: { kind: 'person', id: 'lumen-andrea-ferri', role: t('owner', 'titolare') }, at: '2026-11-03T09:15:00+01:00', what: t('Authorised the single transfer and signed the F24', 'Ha autorizzato il bonifico unico e firmato l’F24') },
    ],
  },
  '2026-09': {
    closedOn: '2026-10-07',
    sealedAt: '2026-10-02T09:58:00+02:00',
    sizes: { lul: 1.8, transfers: 0.2, f24: 0.3, ledger: 0.4, sepa: 0.1, payslips: 9.6 },
    differences: 9,
    anomalies: { solved: 5, asked: 3 },
    steps: [
      { by: { kind: 'agent', agent: 'attendance', confidence: 0.95 }, at: '2026-09-25T06:05:00+02:00', what: t('Timesheet closed: 5 anomalies solved, 3 corrections asked of the people', 'Cartellino chiuso: 5 anomalie risolte, 3 correzioni chieste alle persone') },
      { by: { kind: 'agent', agent: 'payroll', confidence: 0.97 }, at: '2026-09-28T22:15:00+02:00', what: t('42 payslips calculated, 9 differences explained with their sources', '42 cedolini calcolati, 9 differenze spiegate con le fonti') },
      { by: { kind: 'agent', agent: 'verification', confidence: 0.97 }, at: '2026-09-29T06:50:00+02:00', what: t('Net pay, F24 and transfers checked again: right to the cent', 'Netti, F24 e distinta ricontrollati: tornano al centesimo') },
      { by: { kind: 'person', id: 'advisor', role: t('advisor', 'consulente') }, at: '2026-09-30T16:20:00+02:00', what: t('Approved the 42 payslips', 'Ha approvato i 42 cedolini') },
      { by: { kind: 'person', id: 'lumen-andrea-ferri', role: t('owner', 'titolare') }, at: '2026-10-05T09:02:00+02:00', what: t('Authorised the single transfer and signed the F24', 'Ha autorizzato il bonifico unico e firmato l’F24') },
    ],
  },
}

/** November's close so far: the night's attendance check and the payroll agent's payslips, waiting for the advisor. */
const openSteps: Record<string, ArchiveStep[]> = {
  '2026-11': [
    { by: { kind: 'agent', agent: 'attendance', confidence: 0.93 }, at: '2026-11-29T02:17:00+01:00', what: t('Timesheet checked: 8 anomalies, 5 closed, the others with the people', 'Cartellino controllato: 8 anomalie, 5 chiuse, le altre alle persone') },
    { by: { kind: 'agent', agent: 'payroll', confidence: 0.96 }, at: '2026-11-29T05:40:00+01:00', what: t('42 payslips calculated, sent to the advisor to approve', '42 cedolini calcolati, mandati alla consulente da approvare') },
    { by: { kind: 'agent', agent: 'verification', confidence: 0.96 }, at: '2026-11-29T06:10:00+01:00', what: t('Net pay and F24 checked again: they agree', 'Netti e F24 ricontrollati: d’accordo') },
  ],
}

type PayrollArchiveMonth = {
  month: string
  /** `open`: the close under way (November); `closed`: done and archived. */
  status: 'open' | 'closed'
  payslips: number
  gross: number
  net: number
  employerCost: number
  payDate: string
  f24: { total: number; due: string; paidOn?: string }
  /** When the LUL was sealed; none while the month is open. */
  sealedAt?: string
  closedOn?: string
  sizes?: Record<ArchiveDocument, number>
  /** Who did what, for the months People closed. */
  steps?: ArchiveStep[]
}

/** A company's payroll year, newest first: the engine's months, then the archived ones. */
function payrollArchiveOf(companyId: CompanyId, year: number): PayrollArchiveMonth[] {
  if (companyId !== 'lumen' || year !== 2026) return []
  const engine = (['2026-11', '2026-10', '2026-09'] as PayMonth[]).map((month): PayrollArchiveMonth => {
    const run = payrollRunOf(companyId, month)
    const f24 = f24Of(companyId, month)
    const done = archiveSteps[month]
    return {
      month,
      status: done ? 'closed' : 'open',
      payslips: run.payslips,
      gross: run.gross,
      net: run.net,
      employerCost: run.employerCost,
      payDate: run.payDate,
      f24: { total: f24.total, due: f24.due, paidOn: f24.status === 'paid' ? f24.due : undefined },
      sealedAt: done?.sealedAt,
      closedOn: done?.closedOn,
      sizes: done?.sizes,
      steps: done?.steps ?? openSteps[month],
    }
  })
  const before = [...archivedMonths].reverse().map(
    (one): PayrollArchiveMonth => ({
      month: one.month,
      status: 'closed',
      payslips: one.payslips,
      gross: one.gross,
      net: one.net,
      employerCost: one.employerCost,
      payDate: one.payDate,
      f24: { total: one.f24, due: one.f24PaidOn, paidOn: one.f24PaidOn },
      sealedAt: one.sealedAt,
      sizes: one.sizes,
    }),
  )
  return [...engine, ...before]
}

// --- Pension funds ----------------------------------------------------------------------------

type PensionFundId = 'cometa' | 'orobica'
type PensionFund = { id: PensionFundId; name: string; kind: 'closed' | 'open'; rule: Text }

const pensionFunds: PensionFund[] = [
  { id: 'cometa', name: 'Cometa', kind: 'closed', rule: t('person 1.2%, company 1.6% of the minimum, plus the month’s TFR', 'lavoratore 1,2%, azienda 1,6% del minimo, più il TFR del mese') },
  { id: 'orobica', name: 'Orobica Previdenza', kind: 'open', rule: t('what the person chose, company 1.6% of the minimum, plus the TFR', 'quanto sceglie la persona, azienda 1,6% del minimo, più il TFR') },
]

/** Who is in which fund at Officine Lumen: everyone on the payroll but these nine keeps the TFR with the company. */
const notEnrolled = ['lumen-andrea-ferri', 'lumen-mirko-bonfanti', 'lumen-giovanni-esposito', 'lumen-federico-valoti', 'lumen-samuele-arnoldi', 'lumen-nicola-morotti', 'lumen-omar-ghisleni', 'lumen-roberto-cortinovis', 'lumen-adrian-personeni']
/** The open fund's members and what each chose to pay every month. */
const openFundChoice: Record<string, number> = { 'lumen-marco-riva': 120, 'lumen-federica-moretti': 100 }

const fundOf = (workerId: string): PensionFundId | undefined => (notEnrolled.includes(workerId) ? undefined : workerId in openFundChoice ? 'orobica' : 'cometa')

type PensionRow = { workerId: string; fund: PensionFundId; worker: number; company: number; tfr: number; total: number }

/** A month's contributions, person by person, from the month's payslips. */
function pensionStatementOf(companyId: CompanyId, month: PayMonth): PensionRow[] {
  if (companyId !== 'lumen') return []
  return payslipsOf(companyId, month).flatMap((slip): PensionRow[] => {
    const fund = fundOf(slip.workerId)
    if (!fund) return []
    // The minimum the payslip paid: a part-time's share of it (Paola Vitali's 75% from 1/11).
    const minimum = slip.earnings.find((line) => line.code === 'base')?.amount ?? 0
    const worker = fund === 'cometa' ? cents(minimum * 0.012) : (openFundChoice[slip.workerId] ?? 0)
    const company = cents(minimum * 0.016)
    const tfr = cents(slip.tfr)
    return [{ workerId: slip.workerId, fund, worker, company, tfr, total: cents(worker + company + tfr) }]
  })
}

/** The payments of the year before September, as the bank debited them (December 2025's paid on 16 January). */
const pensionPaidBefore: { month: string; amount: number; paidOn: string }[] = [
  { month: '2025-12', amount: 7412.3, paidOn: '2026-01-16' },
  { month: '2026-01', amount: 7398.55, paidOn: '2026-02-16' },
  { month: '2026-02', amount: 7406.1, paidOn: '2026-03-16' },
  { month: '2026-03', amount: 7591.4, paidOn: '2026-04-16' },
  { month: '2026-04', amount: 7603.85, paidOn: '2026-05-18' },
  { month: '2026-05', amount: 7788.2, paidOn: '2026-06-16' },
  { month: '2026-06', amount: 7952.65, paidOn: '2026-07-16' },
  { month: '2026-07', amount: 8034.9, paidOn: '2026-08-17' },
  { month: '2026-08', amount: 8011.45, paidOn: '2026-09-16' },
]

type PensionPayment = {
  id: string
  month: string
  members: number
  amount: number
  /** Each fund's share of the transfer. */
  byFund: Record<PensionFundId, number>
  due: string
  status: 'ready' | 'paid'
  paidOn?: string
}

/** The monthly transfers of the year: the paid ones and November's, ready to approve. */
function pensionPaymentsOf(companyId: CompanyId): PensionPayment[] {
  if (companyId !== 'lumen') return []
  const engine = (['2026-09', '2026-10', '2026-11'] as PayMonth[]).map((month): PensionPayment => {
    const rows = pensionStatementOf(companyId, month)
    const share = (fund: PensionFundId) => cents(rows.filter((row) => row.fund === fund).reduce((sum, row) => sum + row.total, 0))
    const due = f24Of(companyId, month).due
    const paid = month !== '2026-11'
    return { id: `pension-${companyId}-${month}`, month, members: rows.length, amount: cents(share('cometa') + share('orobica')), byFund: { cometa: share('cometa'), orobica: share('orobica') }, due, status: paid ? 'paid' : 'ready', paidOn: paid ? due : undefined }
  })
  const before = pensionPaidBefore.map((one): PensionPayment => ({ id: `pension-${companyId}-${one.month}`, month: one.month, members: 33, amount: one.amount, byFund: { cometa: 0, orobica: 0 }, due: one.paidOn, status: 'paid', paidOn: one.paidOn }))
  return [...before, ...engine]
}

/** What waits to be done on the funds beside the payments: the quarter's list, a leaver, a change, a choice. */
type PensionTask = {
  id: string
  fund: PensionFundId | 'tfr-choice'
  workerId?: string
  kind: 'quarter-list' | 'leaver' | 'part-time' | 'tfr-choice'
  period: Text
  due?: string
  status: 'preparing' | 'to-report' | 'automatic' | 'to-sign'
}

const pensionTasks: PensionTask[] = [
  { id: 'pt-quarter', fund: 'cometa', kind: 'quarter-list', period: t('Oct–Dec', 'ott–dic'), due: '2027-01-15', status: 'preparing' },
  { id: 'pt-mazzoleni', fund: 'cometa', workerId: 'lumen-giorgio-mazzoleni', kind: 'leaver', period: t('November', 'novembre'), due: '2027-01-15', status: 'to-report' },
  { id: 'pt-vitali', fund: 'cometa', workerId: 'lumen-paola-vitali', kind: 'part-time', period: t('November', 'novembre'), status: 'automatic' },
  { id: 'pt-colombo', fund: 'tfr-choice', workerId: 'lumen-sara-colombo', kind: 'tfr-choice', period: t('from 1/12', 'dal 1/12'), due: '2027-05-31', status: 'to-sign' },
]

/** The funds' coming dates, kept by the Filings agent. */
type PensionReminder = { id: string; day?: string; when?: Text; title: Text; detail: Text }

const pensionReminders: PensionReminder[] = [
  { id: 'pr-november', day: '2026-12-16', title: t('Transfer to Cometa and Orobica Previdenza', 'Bonifico a Cometa e Orobica Previdenza'), detail: t('November · the same day as the F24', 'novembre · lo stesso giorno dell’F24') },
  { id: 'pr-quarter', day: '2027-01-15', title: t('The 4th quarter’s list in Cometa’s company area', 'Distinta del 4° trimestre nell’area aziende di Cometa'), detail: t('with Giorgio Mazzoleni’s leaving', 'con la cessazione di Giorgio Mazzoleni') },
  { id: 'pr-december', day: '2027-01-18', title: t('December’s transfer', 'Bonifico di dicembre'), detail: t('the due day is the 16th, a Saturday', 'la scadenza è il 16, che cade di sabato') },
  { id: 'pr-welfare', when: t('January', 'gennaio'), title: t('Welfare plan: €400 of pension each', 'Piano welfare: 400 € di previdenza a testa'), detail: t('6 people in the Offices, into the fund each already has', '6 persone degli Uffici, nel fondo che ognuno ha già') },
  { id: 'pr-colombo', day: '2027-05-31', title: t('Sara Colombo’s TFR choice', 'Scelta del TFR di Sara Colombo'), detail: t('with no form signed, her TFR goes to Cometa', 'senza modulo firmato, il TFR va a Cometa') },
]

type PensionFacts = {
  funds: PensionFund[]
  /** People on November's payroll, and how many are in each fund. */
  people: number
  members: Record<PensionFundId, number>
  payments: PensionPayment[]
  tasks: PensionTask[]
  reminders: PensionReminder[]
}

function pensionFactsOf(companyId: CompanyId): PensionFacts | undefined {
  if (companyId !== 'lumen') return undefined
  const november = pensionStatementOf(companyId, '2026-11')
  return {
    funds: pensionFunds,
    people: payslipsOf(companyId, '2026-11').length,
    members: { cometa: november.filter((row) => row.fund === 'cometa').length, orobica: november.filter((row) => row.fund === 'orobica').length },
    payments: pensionPaymentsOf(companyId),
    tasks: pensionTasks,
    reminders: pensionReminders,
  }
}

export { fundOf, payrollArchiveOf, pensionFactsOf, pensionFunds, pensionStatementOf }
export type { ArchiveDocument, ArchiveStep, PayrollArchiveMonth, PensionFacts, PensionFund, PensionFundId, PensionPayment, PensionReminder, PensionRow, PensionTask }
