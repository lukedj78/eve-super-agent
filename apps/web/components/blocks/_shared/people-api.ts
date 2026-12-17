import { financeFacts, type FinanceFacts } from './people-finance'
import { agentExceptions, agentJobs, agentPeriods, agentRules, automations, autonomyEvidence, decidedItems, failedJobs, peopleSide, type AgentException, type AgentJob, type AgentPeriods, type AgentRules, type Automation, type AutonomyEvidence, type DecidedItem, type FailedJob, type PeopleSide } from './people-agents'
import {
  addDays,
  agentActions,
  anomalies,
  availability,
  companies,
  companyAgents,
  companyOf,
  deadlines,
  demoNow,
  expenses,
  f24Of,
  hourlyCostOf,
  inbox,
  inboxStats,
  incentives,
  invoices,
  leaveRequests,
  monthHours,
  onPayroll,
  payMonths,
  payrollRunOf,
  payslipOf,
  payslipsOf,
  plannedShiftOf,
  projectEntries,
  projects,
  safetyKinds,
  shiftSwaps,
  today,
  workDays,
  workerOf,
  workers,
  type AgentAction,
  type AgentId,
  type Anomaly,
  type AnomalyStatus,
  type Autonomy,
  type Company,
  type CompanyAgent,
  type CompanyId,
  type ContractorInvoice,
  type Deadline,
  type Expense,
  type ExpenseStatus,
  type Text,
  type F24,
  type InboxItem,
  type Incentive,
  type LeaveRequest,
  type MonthHours,
  type PayMonth,
  type PayrollRun,
  type PayrollStatus,
  type Payslip,
  type Project,
  type ShiftKind,
  type TimeEntry,
  type WorkDay,
  type Worker,
} from './people-data'
import { customFields, customValues, employmentCases, employmentEvents, handedItems, personDocuments, recurringItems, residences, type CustomField, type EmploymentCase, type EmploymentEvent, type HandedItem, type PersonDocument, type RecurringItem } from './people-records'
import { contractorMonths, contractorYears, engagements, type ContractorDocument, type Engagement, type ContractorMonthData, type ContractorYearData, type DocumentDecision } from './people-contractors'
import { contractorRecords, type ContractorRecordData } from './people-contractor-records'
import { contractChanges, exits, type ContractChange, type EmploymentExit } from './people-employment'
import { hiringCases, hiringTemplates, type HiringCase, type HiringTemplate } from './people-hiring'
import { staffBudgetOf, type StaffBudget } from './people-insights'
import { payrollArchiveOf, pensionFactsOf, pensionStatementOf, type PayrollArchiveMonth, type PensionFacts, type PensionRow } from './people-payroll-archive'
import { archivedNotices, boardNotices, companyDocuments, documentArchiveOf, documentKinds, type BoardNotice, type CompanyDocument, type DocumentKind } from './people-documents'
import type { Change, ChangeBy, Decision, PeopleState, PeopleStore } from './people-store'
import { adminSettings, type AdminSettings } from './people-admin'
import { reviewCycles, reviewsOf, type PersonReview, type ReviewCycle } from './people-reviews'
import { attendanceRules, extraPunches, shiftPlans, type AttendanceRules, type ShiftPlan, type Slot } from './people-shifts'
import { grantReports, projectArchive, projectBilling, projectDrafts, projectForecasts, projectPlans, weekHours, type GrantReport, type ProjectArchiveRow, type ProjectBilling, type ProjectDraft, type ProjectForecast, type ProjectPlan, type WeekHours } from './people-projects'

// The API answers on the next turn, as a server would, never in the middle of a render.
const later = <T,>(value: () => T) =>
  new Promise<T>((resolve, reject) => {
    queueMicrotask(() => {
      try {
        resolve(value())
      } catch (error) {
        reject(error)
      }
    })
  })

/** A page of a long list, with how many there are in all. */
type Page<T> = { rows: T[]; total: number }
type PageQuery = { offset?: number; limit?: number }
const paged = <T,>(rows: T[], query: PageQuery = {}): Page<T> => ({ rows: rows.slice(query.offset ?? 0, (query.offset ?? 0) + (query.limit ?? rows.length)), total: rows.length })

type CompanySummary = Pick<Company, 'id' | 'name' | 'legalName' | 'sector' | 'city' | 'tagline'> & { people: number; collaborators: number; entities: number }
type TimesheetRow = { workerId: string; departmentId: string; team?: string; hours: MonthHours; anomalies: number; status: 'ok' | 'anomaly' }
type PayslipDifference = { workerId: string; departmentId: string; gross: number; net: number; previousNet?: number; difference?: number }
type ProjectDetail = Project & { cost: number; hours: number; budgetHours: number; revenueEarned: number; margin: number }
type ShiftWeek = { from: string; days: string[]; rows: { workerId: string; departmentId: string; shifts: (ShiftKind | null)[]; hours: number }[]; published: boolean }
type DayPresence = { day: string; people: number; present: number; holiday: number; sick: number; remote: number; other: number }
type Digest = { closedTonight: number; waiting: number; decided: number; automated: number; anomaliesOpen: number; savingsFound: number }
type DecisionResult = { ok: true; at: string } | { ok: false; reason: string }
/** A company's archive: each kind with who sees it and how many it holds, the folders by month, the whole count. */
type DocumentArchiveView = { kinds: (DocumentKind & { count: number })[]; folders: { month: string; count: number }[]; total: number; expiring: number }
type PersonFile = { events: EmploymentEvent[]; documents: PersonDocument[]; residence?: { street: string; city: string }; customFields: { field: CustomField; value: string }[]; cases: EmploymentCase[]; recurring: RecurringItem[]; handed: HandedItem[] }
/** A collaborators' month as it stands: each document with the decision a person took on it, and the transfers once prepared. */
type ContractorMonth = Omit<ContractorMonthData, 'documents'> & {
  documents: (ContractorDocument & { decided?: { decision: DocumentDecision; at: string; by: ChangeBy } })[]
  transfersPrepared?: { at: string; by: ChangeBy }
}
/** An engagement as it stands: the notice to the Labour Inspectorate once a person sent it. */
type EngagementState = Engagement & { noticeSent?: { at: string; by: ChangeBy } }

/** A change of contract as it stands: sent for signature by a person, then signed. */
type ContractChangeState = ContractChange & { sent?: { at: string; by: ChangeBy } }
/** An exit as it stands: closed once a person confirms it. */
type ExitState = EmploymentExit & { closed?: { at: string; by: ChangeBy } }
/** A case of hiring, change or ending as it stands: the person's role and department from their record, the deadline from the dataset's, and who filed it. */
type HiringCaseState = HiringCase & { role: Text; department: Text; due: string; filed?: { at: string; by: ChangeBy }; /** The Ministry turned the notice back: the person sends it again. */ rejected?: boolean }

type PeopleApi = {
  listCompanies(): Promise<CompanySummary[]>
  getCompany(id: CompanyId): Promise<Company>
  listPeople(query: { companyId: CompanyId; departmentId?: string; entityId?: string; kind?: Worker['kind']; status?: Worker['status'][]; search?: string } & PageQuery): Promise<Page<Worker>>
  getPerson(id: string): Promise<Worker | undefined>
  /** A person's file beyond the record: the employment step by step, the documents, residence, custom fields, cases, recurring items. */
  getPersonFile(workerId: string): Promise<PersonFile>
  /** A company's settings (R8–R11): roles and field permissions, invitations, delegations, assistants, sign-on; none when it has none filled in. */
  getAdminSettings(companyId: CompanyId): Promise<AdminSettings | undefined>
  /** The company's performance review cycle (R20) and where each person stands in it; none when it runs no cycle. */
  getReviews(companyId: CompanyId): Promise<{ cycle: ReviewCycle; rows: PersonReview[] } | undefined>
  getWorkDays(query: { workerId: string; from: string; to: string }): Promise<WorkDay[]>
  /**
   * Who works on a day, from the company's people's days: the people on the payroll that day, those on a shift or at
   * the office, on holiday, sick, from home, and the rest (a training, a day off).
   */
  getDayPresence(query: { companyId: CompanyId; day: string }): Promise<DayPresence>
  getTimesheet(query: { companyId: CompanyId; month: PayMonth; departmentId?: string } & PageQuery): Promise<Page<TimesheetRow>>
  getShiftWeek(query: { companyId: CompanyId; from: string; departmentId?: string }): Promise<ShiftWeek>
  /** `rejected`: a person turned the swap down. */
  listShiftSwaps(companyId: CompanyId): Promise<((typeof shiftSwaps)[number] & { rejected?: boolean })[]>
  getAvailability(companyId: CompanyId): Promise<typeof availability>
  publishShifts(query: { companyId: CompanyId; week: string }, by?: ChangeBy): Promise<DecisionResult>
  /** A week being planned (G1–G4): the forecast, the answers, the agent's draft with its suggestion as decided, the swaps. */
  getShiftPlan(query: { companyId: CompanyId; week: string }): Promise<ShiftPlanState | undefined>
  decideShiftSuggestion(id: string, applied: boolean, by?: ChangeBy): Promise<DecisionResult>
  decideShiftSwap(id: string, decision: 'approved' | 'rejected', by?: ChangeBy): Promise<DecisionResult>
  /** How each department counts its clock-ins (G6a). */
  getAttendanceRules(companyId: CompanyId): Promise<AttendanceRules[]>
  listAnomalies(query: { companyId: CompanyId; month?: PayMonth; status?: AnomalyStatus[] }): Promise<Anomaly[]>
  resolveAnomaly(id: string, accepted: boolean, by?: ChangeBy): Promise<DecisionResult>
  listLeaveRequests(query: { companyId: CompanyId; status?: LeaveRequest['status'][]; workerId?: string }): Promise<LeaveRequest[]>
  requestLeave(request: Omit<LeaveRequest, 'id' | 'status' | 'requestedOn'>, by?: ChangeBy): Promise<LeaveRequest>
  decideLeave(id: string, decision: 'approved' | 'rejected', by?: ChangeBy): Promise<DecisionResult>
  getPayrollRun(query: { companyId: CompanyId; month: PayMonth; entityId?: string }): Promise<PayrollRun>
  listPayslips(query: { companyId: CompanyId; month: PayMonth; entityId?: string; departmentId?: string } & PageQuery): Promise<Page<Payslip>>
  getPayslip(workerId: string, month: PayMonth): Promise<Payslip | undefined>
  listPayslipDifferences(query: { companyId: CompanyId; month: PayMonth; over?: number }): Promise<PayslipDifference[]>
  approvePayroll(query: { companyId: CompanyId; month: PayMonth }, by?: ChangeBy): Promise<DecisionResult>
  payPayroll(query: { companyId: CompanyId; month: PayMonth }, by?: ChangeBy): Promise<DecisionResult>
  getF24(query: { companyId: CompanyId; month: PayMonth; entityId?: string }): Promise<F24>
  listContractorInvoices(query: { companyId: CompanyId; month?: PayMonth }): Promise<ContractorInvoice[]>
  /** The collaborators' month (artboard R3b): documents checked against the fees, transfers, F24 and filings. */
  getContractorMonth(query: { companyId: CompanyId; month: PayMonth }): Promise<ContractorMonth | undefined>
  /** A person accepts a document's difference or asks the collaborator: only a document that waits. */
  decideContractorDocument(id: string, decision: DocumentDecision, by?: ChangeBy): Promise<DecisionResult>
  /** A person confirms the month's transfers: the SEPA file is prepared. */
  prepareContractorTransfers(query: { companyId: CompanyId; month: PayMonth }, by?: ChangeBy): Promise<DecisionResult>
  /** The collaborators' year (artboard R3b-anno): the CU by kind, the deadlines and the 770's months. */
  getContractorYear(query: { companyId: CompanyId; year: number }): Promise<ContractorYearData | undefined>
  /** A collaborator's engagement being prepared (artboard R3n). */
  getEngagement(workerId: string): Promise<EngagementState | undefined>
  /** A person sends the notice to the Labour Inspectorate the agent filled in: before the job starts. */
  sendEngagementNotice(id: string, by?: ChangeBy): Promise<DecisionResult>
  /** A collaborator's record (artboard R3a): contract, documents, signs of subordination, ledger and CU. */
  getContractorRecord(workerId: string): Promise<ContractorRecordData | undefined>
  /** A person's change of contract under way (artboard R2v), if there is one. */
  getContractChange(workerId: string): Promise<ContractChangeState | undefined>
  /** A person sends the agreement for signature: the person signs first, then the owner. */
  sendContractChange(id: string, by?: ChangeBy): Promise<DecisionResult>
  /** A person's exit under way (artboard R2c), if there is one. */
  getExit(workerId: string): Promise<ExitState | undefined>
  /** A person confirms the end of the employment: it can't be undone. */
  closeEmployment(workerId: string, by?: ChangeBy): Promise<DecisionResult>
  /** Every case on the company's employment contracts (artboard F0): hires, changes and endings, with where each stands. */
  listHiring(companyId: CompanyId): Promise<HiringCaseState[]>
  /** The company's library of contract templates, letters, clauses and attachments (artboard F0m). */
  listHiringTemplates(companyId: CompanyId): Promise<HiringTemplate[]>
  /** A person has the labour consultant send a hire's Unilav: it can't be taken back, only corrected. */
  fileHireNotice(workerId: string, by?: ChangeBy): Promise<DecisionResult>
  listProjects(query: { companyId: CompanyId; status?: Project['status'][] }): Promise<ProjectDetail[]>
  getProject(id: string): Promise<ProjectDetail | undefined>
  /** The offers and the closed projects behind the portfolio's other tabs (C1). */
  listProjectArchive(companyId: CompanyId): Promise<ProjectArchiveRow[]>
  /** The new project the projects agent drafts from similar ones (C2). */
  getProjectDraft(companyId: CompanyId): Promise<ProjectDraft | undefined>
  /** The weeks ahead of a project: the load, the agent's reassignment, what losing a person costs (C3). */
  getProjectPlan(projectId: string): Promise<ProjectPlan | undefined>
  /** A person's week day by day, with where each proposed hour comes from (C4). */
  getWeekHours(query: { workerId: string; week: string }): Promise<WeekHours | undefined>
  /** The margin month by month and the Super agent's ways out (C5). */
  getProjectForecast(projectId: string): Promise<ProjectForecast | undefined>
  /** The progress invoices and the pro forma waiting (C6). */
  getProjectBilling(projectId: string): Promise<ProjectBilling | undefined>
  /** A grant's report: period, ceiling, signatures, the reviewer (C7). */
  getGrantReport(projectId: string): Promise<GrantReport | undefined>
  listTimeEntries(query: { projectId?: string; workerId?: string; companyId?: CompanyId; week?: string }): Promise<TimeEntry[]>
  addTimeEntry(entry: Omit<TimeEntry, 'id'>, by?: ChangeBy): Promise<TimeEntry>
  getHourlyCost(workerId: string, month: PayMonth): Promise<ReturnType<typeof hourlyCostOf>>
  listExpenses(query: { companyId: CompanyId; status?: ExpenseStatus[]; workerId?: string; projectId?: string } & PageQuery): Promise<Page<Expense>>
  decideExpense(id: string, decision: Decision, by?: ChangeBy): Promise<DecisionResult>
  assignExpense(id: string, projectId: string | undefined, by?: ChangeBy): Promise<DecisionResult>
  listDeadlines(query: { companyId: CompanyId; area?: 'safety' | 'people-and-filings'; from?: string; to?: string; open?: boolean }): Promise<Deadline[]>
  listIncentives(query: { companyId: CompanyId; status?: Incentive['status'][] }): Promise<Incentive[]>
  activateIncentive(id: string, by?: ChangeBy): Promise<DecisionResult>
  listAgents(companyId: CompanyId): Promise<CompanyAgent[]>
  /** The limits the Super agent works under: when it passes a decision to a person. */
  getAgentRules(companyId: CompanyId): Promise<AgentRules | undefined>
  /** The jobs waiting in the agents' queues and the ones running now. */
  listAgentJobs(companyId: CompanyId): Promise<AgentJob[]>
  /** What stopped an agent and waits for a look: the summary's one exception. */
  listAgentExceptions(companyId: CompanyId): Promise<AgentException[]>
  /** The jobs each agent closed in the last 7 and 30 days, and what went to a person in them. */
  getAgentPeriods(companyId: CompanyId): Promise<AgentPeriods | undefined>
  /** What the owner decided before today, newest first, and what the Super agent now closes alone (A3's tabs). */
  listInboxHistory(companyId: CompanyId): Promise<{ decided: DecidedItem[]; automations: Automation[] }>
  /** What an agent would do alone with more autonomy, and how its kind of work was decided lately (A5a). */
  listAutonomyEvidence(companyId: CompanyId): Promise<AutonomyEvidence[]>
  /** The money side of the week: the bank balance, the pension funds, the thirteenth's estimate (A1m). */
  getFinanceFacts(companyId: CompanyId): Promise<FinanceFacts | undefined>
  /** A company's payroll year month by month, newest first, with its documents and who approved what (B0). */
  getPayrollArchive(query: { companyId: CompanyId; year: number }): Promise<PayrollArchiveMonth[]>
  /** The supplementary pension funds: who is in which, the monthly transfers, what waits, the coming dates (B9). */
  getPensionFunds(companyId: CompanyId): Promise<PensionFacts | undefined>
  /** A month's pension contributions, person by person (B9's statement). */
  getPensionStatement(query: { companyId: CompanyId; month: PayMonth }): Promise<PensionRow[]>
  /** The jobs an agent stopped on, unfinished (A4-error). */
  listFailedJobs(companyId: CompanyId): Promise<FailedJob[]>
  /** People's own side: its agents' jobs and figures, for its operations team (A2p). */
  getPeopleSide(): Promise<PeopleSide>
  setAgentEnabled(companyId: CompanyId, agent: AgentId, enabled: boolean, by?: ChangeBy): Promise<DecisionResult>
  setAgentAutonomy(companyId: CompanyId, agent: AgentId, autonomy: Autonomy, by?: ChangeBy): Promise<DecisionResult>
  listInbox(query: { companyId: CompanyId; status?: InboxItem['status'][]; deciderId?: string }): Promise<InboxItem[]>
  decideInboxItem(id: string, decision: Decision, by?: ChangeBy): Promise<DecisionResult>
  /** Takes a decision back (Undo on its toast or panel): the item waits for its decider again. */
  reopenInboxItem(id: string, by?: ChangeBy): Promise<DecisionResult>
  listAgentActions(query: { companyId: CompanyId; since?: string; agent?: AgentId } & PageQuery): Promise<Page<AgentAction & { undone: boolean; canUndo: boolean }>>
  undoAgentAction(actionId: string, by?: ChangeBy): Promise<DecisionResult>
  getDigest(companyId: CompanyId): Promise<Digest>
  /** The staff budget of a company's year, and what the months before People's payroll cost (artboard R5). */
  getStaffBudget(query: { companyId: CompanyId; year: number }): Promise<StaffBudget | undefined>
  /** The company's archive (artboard R18): each kind of document with who sees it and how many, the folders by month. */
  getDocumentArchive(companyId: CompanyId): Promise<DocumentArchiveView>
  /** The documents the documents agent filed in a month, newest first. */
  listCompanyDocuments(query: { companyId: CompanyId; month: string }): Promise<CompanyDocument[]>
  /** The notice board (artboard R18b): the notices out and scheduled, and how many are archived. */
  listNotices(companyId: CompanyId): Promise<{ notices: BoardNotice[]; archived: number }>
  /** A person sends the reminder now to whoever hasn't confirmed a notice yet. */
  remindNotice(id: string, by?: ChangeBy): Promise<DecisionResult>
}

// --- The state the changes lead to --------------------------------------------------------------

type View = {
  inbox: Map<string, InboxItem['status']>
  anomalies: Map<string, AnomalyStatus>
  leave: Map<string, LeaveRequest['status']>
  newLeave: LeaveRequest[]
  expenses: Map<string, ExpenseStatus>
  expenseProject: Map<string, string | undefined>
  entries: TimeEntry[]
  agentEnabled: Map<string, boolean>
  agentAutonomy: Map<string, Autonomy>
  undone: Map<string, Change>
  incentives: Set<string>
  payroll: Map<string, PayrollStatus>
  published: Set<string>
  actions: AgentAction[]
  documents: Map<string, { decision: DocumentDecision; at: string; by: ChangeBy }>
  transfers: Map<string, { at: string; by: ChangeBy }>
  notices: Map<string, { at: string; by: ChangeBy }>
  sentChanges: Map<string, { at: string; by: ChangeBy }>
  closedExits: Map<string, { at: string; by: ChangeBy }>
  /** Each sending of a hire's Unilav: the first is turned back by the Ministry in the demo, the second is accepted. */
  filedHires: Map<string, { at: string; by: ChangeBy }[]>
  /** The shifts agent's suggestions a person decided: applied (true) or set aside. */
  suggestions: Map<string, boolean>
  swaps: Map<string, 'approved' | 'rejected'>
  /** When a week of shifts was published, and by whom. */
  publishedAt: Map<string, { at: string; by: ChangeBy }>
}

const inboxByRef = (type: InboxItem['ref']['type'], id: string) => inbox.find((item) => item.ref.type === type && item.ref.id === id)

/** Replays the changes over the dataset. The last state is remembered: blocks ask often between two changes. */
function viewOf(state: PeopleState): View {
  const view: View = {
    inbox: new Map(),
    anomalies: new Map(),
    leave: new Map(),
    newLeave: [],
    expenses: new Map(),
    expenseProject: new Map(),
    entries: [],
    agentEnabled: new Map(),
    agentAutonomy: new Map(),
    undone: new Map(),
    incentives: new Set(),
    payroll: new Map(),
    published: new Set(),
    actions: [],
    documents: new Map(),
    transfers: new Map(),
    notices: new Map(),
    sentChanges: new Map(),
    closedExits: new Map(),
    filedHires: new Map(),
    suggestions: new Map(),
    swaps: new Map(),
    publishedAt: new Map(),
  }
  state.changes.forEach((change, index) => {
    const line = (kind: AgentAction['kind'], target?: AgentAction['target'], extra: Partial<AgentAction> = {}) =>
      view.actions.push({ id: `act-change-${index + 1}`, companyId: companyOfChange(change) ?? state.company, at: change.at, actor: change.by, kind, target, sources: [], ...extra })
    switch (change.type) {
      case 'inbox-decided': {
        view.inbox.set(change.id, change.decision === 'correction-asked' ? 'correction-asked' : change.decision)
        const item = inbox.find((one) => one.id === change.id)
        if (item && change.decision !== 'correction-asked') {
          if (item.ref.type === 'expense') view.expenses.set(item.ref.id, change.decision === 'approved' ? 'approved' : 'rejected')
          if (item.ref.type === 'anomaly') view.anomalies.set(item.ref.id, 'closed')
          if (item.ref.type === 'incentive' && change.decision === 'approved') view.incentives.add(item.ref.id)
          if (item.ref.type === 'payroll' && change.decision === 'approved') view.payroll.set(item.ref.id, 'approved')
          if (item.ref.type === 'shift-week' && change.decision === 'approved') view.published.add(`${item.companyId}|${item.ref.id}`)
        }
        line(change.decision === 'rejected' ? 'rejected' : 'approved', { type: 'inbox', id: change.id })
        break
      }
      case 'inbox-reopened': {
        view.inbox.delete(change.id)
        const item = inbox.find((one) => one.id === change.id)
        if (item?.ref.type === 'expense') view.expenses.delete(item.ref.id)
        if (item?.ref.type === 'anomaly') view.anomalies.delete(item.ref.id)
        if (item?.ref.type === 'incentive') view.incentives.delete(item.ref.id)
        line('undone', { type: 'inbox', id: change.id })
        break
      }
      case 'anomaly-resolved':
        view.anomalies.set(change.id, 'closed')
        line('anomaly-closed', { type: 'anomaly', id: change.id })
        break
      case 'leave-requested':
        view.newLeave.push(change.request)
        break
      case 'leave-decided':
        view.leave.set(change.id, change.decision)
        line(change.decision === 'approved' ? 'approved' : 'rejected', { type: 'leave', id: change.id })
        break
      case 'expense-decided':
        view.expenses.set(change.id, change.decision === 'approved' ? 'approved' : change.decision === 'rejected' ? 'rejected' : 'submitted')
        line(change.decision === 'rejected' ? 'rejected' : 'approved', { type: 'expense', id: change.id })
        break
      case 'expense-assigned':
        view.expenseProject.set(change.id, change.projectId)
        line('expense-attributed', { type: 'expense', id: change.id })
        break
      case 'time-entry-added':
        view.entries.push(change.entry)
        break
      case 'agent-enabled':
        view.agentEnabled.set(`${change.companyId}|${change.agent}`, change.enabled)
        break
      case 'agent-autonomy':
        view.agentAutonomy.set(`${change.companyId}|${change.agent}`, change.autonomy)
        break
      case 'action-undone': {
        view.undone.set(change.actionId, change)
        const action = agentActions.find((one) => one.id === change.actionId)
        if (action?.kind === 'expense-attributed' && action.target) view.expenseProject.set(action.target.id, undefined)
        if (action?.kind === 'anomaly-closed' && action.target) view.anomalies.set(action.target.id, 'open')
        line('undone', action?.target, { undoes: change.actionId })
        break
      }
      case 'incentive-activated':
        view.incentives.add(change.id)
        break
      case 'payroll-approved':
        view.payroll.set(`run-${change.companyId}-${change.month}`, 'approved')
        line('approved', { type: 'payroll', id: `run-${change.companyId}-${change.month}` })
        break
      case 'payroll-paid':
        view.payroll.set(`run-${change.companyId}-${change.month}`, 'paid')
        line('payment-prepared', { type: 'payroll', id: `run-${change.companyId}-${change.month}` })
        break
      case 'shifts-published':
        view.published.add(`${change.companyId}|${change.week}`)
        view.publishedAt.set(`${change.companyId}|${change.week}`, { at: change.at, by: change.by })
        break
      case 'contractor-document-decided':
        view.documents.set(change.id, { decision: change.decision, at: change.at, by: change.by })
        line(change.decision === 'accepted' ? 'approved' : 'rejected', { type: 'contractor-document', id: change.id })
        break
      case 'engagement-notice-sent':
        view.notices.set(change.id, { at: change.at, by: change.by })
        line('approved', { type: 'engagement', id: change.id })
        break
      case 'contractor-transfers-prepared':
        view.transfers.set(`${change.companyId}|${change.month}`, { at: change.at, by: change.by })
        line('payment-prepared', { type: 'contractor-transfers', id: `${change.companyId}-${change.month}` })
        break
      case 'contract-change-sent':
        view.sentChanges.set(change.id, { at: change.at, by: change.by })
        break
      case 'employment-closed':
        view.closedExits.set(change.workerId, { at: change.at, by: change.by })
        break
      case 'hire-notice-filed':
        view.filedHires.set(change.workerId, [...(view.filedHires.get(change.workerId) ?? []), { at: change.at, by: change.by }])
        line('approved', { type: 'worker', id: change.workerId })
        break
      case 'shift-suggestion-decided':
        view.suggestions.set(change.id, change.applied)
        break
      case 'shift-swap-decided':
        view.swaps.set(change.id, change.decision)
        break
    }
  })
  return view
}

function companyOfChange(change: Change): CompanyId | undefined {
  if ('companyId' in change) return change.companyId
  if (change.type === 'inbox-decided' || change.type === 'inbox-reopened') return inbox.find((one) => one.id === change.id)?.companyId
  if (change.type === 'anomaly-resolved') return anomalies.find((one) => one.id === change.id)?.companyId
  if (change.type === 'expense-decided' || change.type === 'expense-assigned') return expenses.find((one) => one.id === change.id)?.companyId
  if (change.type === 'leave-requested') return change.request.companyId
  if (change.type === 'time-entry-added') return change.entry.companyId
  if (change.type === 'action-undone') return agentActions.find((one) => one.id === change.actionId)?.companyId
  if (change.type === 'engagement-notice-sent') return engagements.find((one) => one.id === change.id)?.companyId
  if (change.type === 'contractor-document-decided') return contractorMonths.flatMap((month) => month.documents).find((one) => one.id === change.id)?.companyId
  return undefined
}

const searchable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** The company's owner acts when a method isn't told who. */
const ownerOf = (companyId: CompanyId): ChangeBy => ({ kind: 'person', id: companyOf(companyId).ownerId })

function createPeopleApi(store: PeopleStore): PeopleApi {
  let lastState: PeopleState | undefined
  let lastView: View | undefined
  const view = () => {
    const state = store.get()
    if (state !== lastState) {
      lastState = state
      lastView = viewOf(state)
    }
    return lastView!
  }
  /** When a change happens: the demo's clock, a minute on for each change made, in Italian time as the dataset writes it. */
  const now = () => italianTime(Date.parse(demoNow) + (store.get().changes.length + 1) * 60000)
  const append = (change: Change) => {
    store.append(change)
    return { ok: true as const, at: change.at }
  }
  const refuse = (reason: string): DecisionResult => ({ ok: false, reason })

  const inboxItems = (companyId: CompanyId) => inbox.filter((item) => item.companyId === companyId).map((item) => ({ ...item, status: view().inbox.get(item.id) ?? item.status }))
  const anomalyList = (companyId: CompanyId) =>
    anomalies
      .filter((anomaly) => anomaly.companyId === companyId)
      .map((anomaly) => {
        const decided = view().anomalies.get(anomaly.id)
        const item = inboxByRef('anomaly', anomaly.id)
        const inboxStatus = item ? view().inbox.get(item.id) : undefined
        return { ...anomaly, status: decided ?? (inboxStatus === 'correction-asked' ? 'with-person' : anomaly.status) }
      })
  const expenseList = (companyId: CompanyId) =>
    expenses
      .filter((one) => one.companyId === companyId)
      .map((one) => ({ ...one, status: view().expenses.get(one.id) ?? one.status, projectId: view().expenseProject.has(one.id) ? view().expenseProject.get(one.id) : one.projectId }))
  const runStatus = (companyId: CompanyId, month: PayMonth) => view().payroll.get(`run-${companyId}-${month}`)
  const entriesOf = (project: Project) => [...projectEntries(project), ...view().entries.filter((entry) => entry.projectId === project.id)]
  /** An entry another one corrects no longer counts: the newest row of a chain is the one in force. */
  const inForce = (entries: TimeEntry[]) => {
    const replaced = new Set(entries.map((entry) => entry.corrects).filter((id): id is string => Boolean(id)))
    return entries.filter((entry) => !replaced.has(entry.id))
  }
  const detail = (project: Project): ProjectDetail => {
    const entries = inForce(entriesOf(project))
    const hours = entries.reduce((sum, entry) => sum + entry.hours, 0)
    const budgetHours = project.budget.reduce((sum, line) => sum + line.hours, 0)
    const cost = entries.reduce((sum, entry) => {
      const worker = workerOf(entry.workerId)
      const month = payMonths.find((one) => entry.week.startsWith(one)) ?? '2026-11'
      const rate = worker ? (hourlyCostOf(worker, month)?.real ?? (worker.fee ? worker.fee.amount / 160 : 30)) : 30
      return sum + entry.hours * rate
    }, 0) + project.externalCosts.reduce((sum, one) => sum + one.amount, 0)
    const revenueEarned = project.contract === 'subscription' ? project.value * 3 : project.value * project.progress
    return { ...project, cost: Math.round(cost), hours, budgetHours, revenueEarned: Math.round(revenueEarned), margin: revenueEarned ? (revenueEarned - cost) / revenueEarned : 0 }
  }
  const agentsOf = (companyId: CompanyId) =>
    companyAgents(companyId).map((agent) => ({
      ...agent,
      // A company whose jobs are written out (people-agents.ts) counts its queue and its running work from them.
      ...(agentJobs.some((job) => job.companyId === companyId)
        ? {
            queued: agentJobs.filter((job) => job.companyId === companyId && job.agent === agent.agent && job.stage === 'queued').length,
            running: agentJobs.filter((job) => job.companyId === companyId && job.agent === agent.agent && job.stage === 'running').length,
          }
        : {}),
      enabled: view().agentEnabled.get(`${companyId}|${agent.agent}`) ?? agent.enabled,
      autonomy: view().agentAutonomy.get(`${companyId}|${agent.agent}`) ?? agent.autonomy,
    }))

  return {
    listCompanies: () =>
      later(() =>
        companies.map((company) => ({
          id: company.id,
          name: company.name,
          legalName: company.legalName,
          sector: company.sector,
          city: company.city,
          tagline: company.tagline,
          people: workers.filter((worker) => worker.companyId === company.id && worker.kind === 'employee' && worker.status !== 'starting').length,
          collaborators: workers.filter((worker) => worker.companyId === company.id && worker.kind === 'contractor').length,
          entities: company.entities.length,
        })),
      ),
    getCompany: (id) => later(() => companyOf(id)),
    listPeople: (query) =>
      later(() => {
        const words = query.search ? searchable(query.search) : ''
        const rows = workers.filter(
          (worker) =>
            worker.companyId === query.companyId &&
            (!query.departmentId || worker.departmentId === query.departmentId) &&
            (!query.entityId || worker.entityId === query.entityId) &&
            (!query.kind || worker.kind === query.kind) &&
            (!query.status || query.status.includes(worker.status)) &&
            (!words || searchable(`${worker.first} ${worker.last} ${worker.role.en} ${worker.role.it}`).includes(words)),
        )
        return paged(rows, query)
      }),
    getPerson: (id) => later(() => workerOf(id)),
    getAdminSettings: (companyId) => later(() => adminSettings[companyId]),
    getReviews: (companyId) =>
      later(() => {
        const cycle = reviewCycles[companyId]
        const company = companies.find((one) => one.id === companyId)
        if (!cycle || !company) return undefined
        return { cycle, rows: reviewsOf(companyId, workers.filter((worker) => worker.companyId === companyId), company.ownerId) }
      }),
    getPersonFile: (workerId) =>
      later(() => {
        const worker = workerOf(workerId)
        return {
          events: employmentEvents.filter((one) => one.workerId === workerId),
          documents: personDocuments.filter((one) => one.workerId === workerId),
          residence: residences[workerId],
          customFields: (worker ? (customFields[worker.companyId] ?? []) : []).flatMap((field) => {
            const value = customValues[workerId]?.[field.id]
            return value === undefined ? [] : [{ field, value }]
          }),
          cases: employmentCases.filter((one) => one.workerId === workerId),
          recurring: recurringItems.filter((one) => one.workerId === workerId),
          handed: handedItems.filter((one) => one.workerId === workerId),
        }
      }),
    getDayPresence: ({ companyId, day }) =>
      later(() => {
        // The people on the payroll that day: hired by then, not gone yet, employees only.
        const staff = workers.filter((worker) => worker.companyId === companyId && worker.kind === 'employee' && (!worker.startsOn || worker.startsOn <= day) && (!worker.endsOn || worker.endsOn >= day))
        const days = staff.map((worker) => workDays(worker, day, day)[0])
        const count = (pick: (one: WorkDay) => boolean) => days.filter((one) => one && pick(one)).length
        const holiday = count((one) => one.absence?.kind === 'holiday')
        const sick = count((one) => one.absence?.kind === 'sick')
        const remote = count((one) => !one.absence && Boolean(one.remote))
        const present = count((one) => !one.absence && !one.remote && one.shift !== null)
        return { day, people: staff.length, present, holiday, sick, remote, other: staff.length - present - holiday - sick - remote }
      }),
    getWorkDays: (query) =>
      later(() => {
        const worker = workerOf(query.workerId)
        if (!worker) return []
        // A correction the person or the agent made shows on the day: the proposed clock-in or out is added. A clock-in
        // the plan's days don't hold (someone who came without a call) shows too.
        return workDays(worker, query.from, query.to).map((planned) => {
          const extra = extraPunches.filter((one) => one.workerId === planned.workerId && one.date === planned.date)
          const day = extra.length ? { ...planned, punches: [...planned.punches, ...extra.map(({ at, direction, source }) => ({ at, direction, source }))] } : planned
          const anomaly = day.anomalyId ? anomalies.find((one) => one.id === day.anomalyId) : undefined
          if (!anomaly || anomalyList(worker.companyId).find((one) => one.id === anomaly.id)?.status !== 'closed') return day
          if (anomaly.proposal.kind === 'set-out' && typeof anomaly.proposal.value === 'string') return { ...day, punches: [...day.punches, { at: anomaly.proposal.value, direction: 'out' as const, source: 'web' as const }] }
          if (anomaly.proposal.kind === 'set-in' && typeof anomaly.proposal.value === 'string') return { ...day, punches: [{ at: anomaly.proposal.value, direction: 'in' as const, source: 'web' as const }, ...day.punches] }
          return day
        })
      }),
    getTimesheet: (query) =>
      later(() => {
        const open = anomalyList(query.companyId).filter((anomaly) => anomaly.date.startsWith(query.month) && anomaly.status !== 'closed')
        const rows = onPayroll(query.companyId, query.month)
          .filter((worker) => !query.departmentId || worker.departmentId === query.departmentId)
          .map((worker) => {
            const count = open.filter((anomaly) => anomaly.workerId === worker.id).length
            return { workerId: worker.id, departmentId: worker.departmentId, team: worker.team, hours: monthHours(worker, query.month), anomalies: count, status: count ? ('anomaly' as const) : ('ok' as const) }
          })
        return paged(rows, query)
      }),
    getShiftWeek: (query) =>
      later(() => {
        const days = Array.from({ length: 7 }, (_, index) => new Date(Date.parse(`${query.from}T12:00:00Z`) + index * 86400000).toISOString().slice(0, 10))
        const rows = workers
          .filter((worker) => worker.companyId === query.companyId && worker.kind === 'employee' && (!query.departmentId || worker.departmentId === query.departmentId))
          .map((worker) => {
            const shifts = days.map((date) => plannedShiftOf(worker, date))
            const hours = shifts.reduce((sum, shift) => sum + (shift ? shiftHours(shift) : 0), 0)
            return { workerId: worker.id, departmentId: worker.departmentId, shifts, hours }
          })
        return { from: query.from, days, rows, published: view().published.has(`${query.companyId}|${query.from}`) }
      }),
    listShiftSwaps: (companyId) =>
      later(() =>
        shiftSwaps
          .filter((swap) => swap.companyId === companyId)
          .map((swap) => {
            const decided = view().swaps.get(swap.id)
            return decided ? { ...swap, status: decided === 'approved' ? ('approved' as const) : swap.status, rejected: decided === 'rejected' || undefined } : swap
          }),
      ),
    getShiftPlan: ({ companyId, week }) =>
      later(() => {
        const plan = shiftPlans.find((one) => one.companyId === companyId && one.week === week)
        if (!plan) return undefined
        const days = Array.from({ length: 7 }, (_, index) => addDays(plan.from, index))
        const applied = view().suggestions.get(plan.suggestion.id)
        const rows = Object.entries(plan.draft.rows).map(([workerId, planned]) => {
          let shifts = [...planned]
          if (applied && workerId === plan.suggestion.workerId) shifts = moveSlot(shifts, days, plan.suggestion.from, plan.suggestion.to)
          return { workerId, departmentId: workerOf(workerId)?.departmentId ?? '', shifts, hours: shifts.reduce((sum, shift) => sum + (shift ? shiftHours(shift) : 0), 0) }
        })
        return {
          ...plan,
          days,
          draft: { ...plan.draft, rows },
          suggestionState: applied === undefined ? ('open' as const) : applied ? ('applied' as const) : ('ignored' as const),
          published: view().published.has(`${companyId}|${week}`),
          publishedAt: view().publishedAt.get(`${companyId}|${week}`),
        }
      }),
    decideShiftSuggestion: (id, applied, by) =>
      later(() => {
        const plan = shiftPlans.find((one) => one.suggestion.id === id)
        if (!plan) return refuse('unknown-suggestion')
        if (view().suggestions.has(id)) return refuse('already-decided')
        return append({ type: 'shift-suggestion-decided', companyId: plan.companyId, id, applied, at: now(), by: by ?? ownerOf(plan.companyId) })
      }),
    decideShiftSwap: (id, decision, by) =>
      later(() => {
        const swap = shiftSwaps.find((one) => one.id === id)
        if (!swap) return refuse('unknown-swap')
        if (view().swaps.has(id) || swap.status !== 'pending') return refuse('already-decided')
        if (swap.waitingFor && decision === 'approved') return refuse('waiting-for-colleague')
        return append({ type: 'shift-swap-decided', companyId: swap.companyId, id, decision, at: now(), by: by ?? ownerOf(swap.companyId) })
      }),
    getAttendanceRules: (companyId) => later(() => attendanceRules.filter((one) => one.companyId === companyId)),
    getAvailability: (companyId) => later(() => availability.filter((one) => workerOf(one.workerId)?.companyId === companyId)),
    publishShifts: (query, by) => later(() => append({ type: 'shifts-published', companyId: query.companyId, week: query.week, at: now(), by: by ?? ownerOf(query.companyId) })),
    listAnomalies: (query) =>
      later(() =>
        anomalyList(query.companyId).filter((anomaly) => (!query.month || anomaly.date.startsWith(query.month)) && (!query.status || query.status.includes(anomaly.status))),
      ),
    resolveAnomaly: (id, accepted, by) =>
      later(() => {
        const anomaly = anomalies.find((one) => one.id === id)
        if (!anomaly) return refuse('unknown-anomaly')
        if (anomalyList(anomaly.companyId).find((one) => one.id === id)?.status === 'closed') return refuse('already-closed')
        return append({ type: 'anomaly-resolved', id, accepted, at: now(), by: by ?? ownerOf(anomaly.companyId) })
      }),
    listLeaveRequests: (query) =>
      later(() =>
        [...leaveRequests, ...view().newLeave]
          .filter((request) => request.companyId === query.companyId && (!query.workerId || request.workerId === query.workerId))
          .map((request) => ({ ...request, status: view().leave.get(request.id) ?? request.status }))
          .filter((request) => !query.status || query.status.includes(request.status)),
      ),
    requestLeave: (request, by) =>
      later(() => {
        const made: LeaveRequest = { ...request, id: `leave-new-${store.get().changes.length + 1}`, status: 'pending', requestedOn: today }
        store.append({ type: 'leave-requested', request: made, at: now(), by: by ?? { kind: 'person', id: request.workerId } })
        return made
      }),
    decideLeave: (id, decision, by) =>
      later(() => {
        const request = [...leaveRequests, ...view().newLeave].find((one) => one.id === id)
        if (!request) return refuse('unknown-request')
        return append({ type: 'leave-decided', id, decision, at: now(), by: by ?? ownerOf(request.companyId) })
      }),
    getPayrollRun: (query) =>
      later(() => {
        const run = payrollRunOf(query.companyId, query.month, query.entityId)
        return { ...run, status: runStatus(query.companyId, query.month) ?? run.status }
      }),
    listPayslips: (query) =>
      later(() =>
        paged(
          payslipsOf(query.companyId, query.month).filter((slip) => (!query.entityId || slip.entityId === query.entityId) && (!query.departmentId || workerOf(slip.workerId)?.departmentId === query.departmentId)),
          query,
        ),
      ),
    getPayslip: (workerId, month) =>
      later(() => {
        const worker = workerOf(workerId)
        return worker ? payslipOf(worker, month) : undefined
      }),
    listPayslipDifferences: (query) =>
      later(() => {
        const before = payMonths[payMonths.indexOf(query.month) - 1]
        const previous = new Map(before ? payslipsOf(query.companyId, before).map((slip) => [slip.workerId, slip.net]) : [])
        return payslipsOf(query.companyId, query.month)
          .map((slip) => {
            const previousNet = previous.get(slip.workerId)
            return { workerId: slip.workerId, departmentId: workerOf(slip.workerId)?.departmentId ?? '', gross: slip.gross, net: slip.net, previousNet, difference: previousNet === undefined ? undefined : Math.round((slip.net - previousNet) * 100) / 100 }
          })
          .filter((row) => query.over === undefined || (row.difference !== undefined && Math.abs(row.difference) > query.over))
      }),
    approvePayroll: (query, by) =>
      later(() => {
        const status = runStatus(query.companyId, query.month) ?? payrollRunOf(query.companyId, query.month).status
        if (status !== 'prepared') return refuse('not-to-approve')
        return append({ type: 'payroll-approved', companyId: query.companyId, month: query.month, at: now(), by: by ?? { kind: 'person', id: 'advisor' } })
      }),
    payPayroll: (query, by) =>
      later(() => {
        const status = runStatus(query.companyId, query.month) ?? payrollRunOf(query.companyId, query.month).status
        if (status !== 'approved') return refuse('approve-first')
        return append({ type: 'payroll-paid', companyId: query.companyId, month: query.month, at: now(), by: by ?? ownerOf(query.companyId) })
      }),
    getF24: (query) => later(() => f24Of(query.companyId, query.month, query.entityId)),
    listContractorInvoices: (query) => later(() => invoices.filter((invoice) => invoice.companyId === query.companyId && (!query.month || invoice.month === query.month))),
    getContractorMonth: (query) =>
      later(() => {
        const found = contractorMonths.find((one) => one.companyId === query.companyId && one.month === query.month)
        if (!found) return undefined
        return {
          ...found,
          documents: found.documents.map((document) => ({ ...document, decided: view().documents.get(document.id) })),
          transfersPrepared: view().transfers.get(`${query.companyId}|${query.month}`),
        }
      }),
    decideContractorDocument: (id, decision, by) =>
      later(() => {
        const document = contractorMonths.flatMap((month) => month.documents).find((one) => one.id === id)
        if (!document) return refuse('unknown-document')
        if (document.check === 'matches') return refuse('nothing-to-decide')
        if (view().documents.has(id)) return refuse('already-decided')
        return append({ type: 'contractor-document-decided', id, decision, at: now(), by: by ?? ownerOf(document.companyId) })
      }),
    prepareContractorTransfers: (query, by) =>
      later(() => {
        if (!contractorMonths.some((one) => one.companyId === query.companyId && one.month === query.month)) return refuse('unknown-month')
        if (view().transfers.has(`${query.companyId}|${query.month}`)) return refuse('already-prepared')
        return append({ type: 'contractor-transfers-prepared', companyId: query.companyId, month: query.month, at: now(), by: by ?? ownerOf(query.companyId) })
      }),
    getEngagement: (workerId) =>
      later(() => {
        const found = engagements.find((one) => one.workerId === workerId)
        return found && { ...found, noticeSent: view().notices.get(found.id) }
      }),
    sendEngagementNotice: (id, by) =>
      later(() => {
        const found = engagements.find((one) => one.id === id)
        if (!found) return refuse('unknown-engagement')
        if (view().notices.has(id)) return refuse('already-sent')
        return append({ type: 'engagement-notice-sent', id, at: now(), by: by ?? ownerOf(found.companyId) })
      }),
    getContractorYear: (query) => later(() => contractorYears.find((one) => one.companyId === query.companyId && one.year === query.year)),
    getContractorRecord: (workerId) => later(() => contractorRecords.find((one) => one.workerId === workerId)),
    getContractChange: (workerId) =>
      later(() => {
        const change = contractChanges.find((one) => one.workerId === workerId)
        return change && { ...change, sent: view().sentChanges.get(change.id) }
      }),
    sendContractChange: (id, by) =>
      later(() => {
        const change = contractChanges.find((one) => one.id === id)
        if (!change) return refuse('unknown-change')
        if (view().sentChanges.has(id)) return refuse('already-sent')
        const worker = workerOf(change.workerId)
        return append({ type: 'contract-change-sent', id, at: now(), by: by ?? ownerOf(worker?.companyId ?? 'lumen') })
      }),
    getExit: (workerId) =>
      later(() => {
        const exit = exits.find((one) => one.workerId === workerId)
        return exit && { ...exit, closed: view().closedExits.get(workerId) }
      }),
    closeEmployment: (workerId, by) =>
      later(() => {
        const exit = exits.find((one) => one.workerId === workerId)
        if (!exit) return refuse('unknown-exit')
        if (view().closedExits.has(workerId)) return refuse('already-closed')
        return append({ type: 'employment-closed', workerId, at: now(), by: by ?? { kind: 'person', id: exit.deciderId } })
      }),
    listHiring: (companyId) =>
      later(() =>
        hiringCases
          .filter((one) => one.companyId === companyId)
          .map((one) => {
            const worker = one.workerId ? workerOf(one.workerId) : undefined
            const deadline = one.deadlineId ? deadlines.find((item) => item.id === one.deadlineId) : undefined
            return { ...one, role: worker?.role ?? one.role, department: (worker ? companyOf(worker.companyId).departments.find((department) => department.id === worker.departmentId)?.name : undefined) ?? one.department, due: deadline?.due ?? one.next.on, filed: one.workerId ? view().filedHires.get(one.workerId)?.[1] : undefined, rejected: one.workerId ? view().filedHires.get(one.workerId)?.length === 1 : undefined }
          }),
      ),
    listHiringTemplates: (companyId) => later(() => hiringTemplates.filter((one) => one.companyId === companyId)),
    fileHireNotice: (workerId, by) =>
      later(() => {
        const found = hiringCases.find((one) => one.workerId === workerId && one.kind === 'hire')
        if (!found) return refuse('unknown-hire')
        if ((view().filedHires.get(workerId)?.length ?? 0) >= 2) return refuse('already-filed')
        return append({ type: 'hire-notice-filed', workerId, at: now(), by: by ?? { kind: 'person', id: 'advisor' } })
      }),
    listProjects: (query) => later(() => projects.filter((project) => project.companyId === query.companyId && (!query.status || query.status.includes(project.status))).map(detail)),
    getProject: (id) =>
      later(() => {
        const project = projects.find((one) => one.id === id)
        return project ? detail(project) : undefined
      }),
    listProjectArchive: (companyId) => later(() => projectArchive.filter((one) => one.companyId === companyId)),
    getProjectDraft: (companyId) => later(() => projectDrafts.find((one) => one.companyId === companyId)),
    getProjectPlan: (projectId) => later(() => projectPlans.find((one) => one.projectId === projectId)),
    getWeekHours: ({ workerId, week }) => later(() => weekHours.find((one) => one.workerId === workerId && one.week === week)),
    getProjectForecast: (projectId) => later(() => projectForecasts.find((one) => one.projectId === projectId)),
    getProjectBilling: (projectId) => later(() => projectBilling.find((one) => one.projectId === projectId)),
    getGrantReport: (projectId) => later(() => grantReports.find((one) => one.projectId === projectId)),
    listTimeEntries: (query) =>
      later(() =>
        projects
          .filter((project) => (!query.projectId || project.id === query.projectId) && (!query.companyId || project.companyId === query.companyId))
          .flatMap(entriesOf)
          .filter((entry) => (!query.workerId || entry.workerId === query.workerId) && (!query.week || entry.week === query.week)),
      ),
    addTimeEntry: (entry, by) =>
      later(() => {
        // Hours are append-only: a correction is a new row naming the one it corrects, the old row stays.
        const made: TimeEntry = { ...entry, id: `te-new-${store.get().changes.length + 1}` }
        store.append({ type: 'time-entry-added', entry: made, at: now(), by: by ?? { kind: 'person', id: entry.workerId } })
        return made
      }),
    getHourlyCost: (workerId, month) =>
      later(() => {
        const worker = workerOf(workerId)
        return worker ? hourlyCostOf(worker, month) : undefined
      }),
    listExpenses: (query) =>
      later(() =>
        paged(
          expenseList(query.companyId).filter((one) => (!query.status || query.status.includes(one.status)) && (!query.workerId || one.workerId === query.workerId) && (!query.projectId || one.projectId === query.projectId)),
          query,
        ),
      ),
    decideExpense: (id, decision, by) =>
      later(() => {
        const found = expenses.find((one) => one.id === id)
        if (!found) return refuse('unknown-expense')
        // Above the threshold the decision belongs to the inbox, where the super agent brought it.
        const item = inboxByRef('expense', id)
        if (item) return append({ type: 'inbox-decided', id: item.id, decision, at: now(), by: by ?? ownerOf(found.companyId) })
        return append({ type: 'expense-decided', id, decision, at: now(), by: by ?? ownerOf(found.companyId) })
      }),
    assignExpense: (id, projectId, by) =>
      later(() => {
        const found = expenses.find((one) => one.id === id)
        if (!found) return refuse('unknown-expense')
        return append({ type: 'expense-assigned', id, projectId, at: now(), by: by ?? ownerOf(found.companyId) })
      }),
    listDeadlines: (query) =>
      later(() =>
        deadlines.filter(
          (deadline) =>
            deadline.companyId === query.companyId &&
            (!query.area || (query.area === 'safety') === safetyKinds.includes(deadline.kind)) &&
            (!query.from || deadline.due >= query.from) &&
            (!query.to || deadline.due <= query.to) &&
            (query.open === undefined || (deadline.status !== 'done') === query.open),
        ),
      ),
    listIncentives: (query) =>
      later(() =>
        incentives
          .filter((one) => one.companyId === query.companyId)
          .map((one) => (view().incentives.has(one.id) ? { ...one, status: 'active' as const } : one))
          .filter((one) => !query.status || query.status.includes(one.status)),
      ),
    activateIncentive: (id, by) =>
      later(() => {
        const found = incentives.find((one) => one.id === id)
        if (!found) return refuse('unknown-incentive')
        if (found.status !== 'to-activate') return refuse('not-applicable')
        const item = inboxByRef('incentive', id)
        if (item) return append({ type: 'inbox-decided', id: item.id, decision: 'approved', at: now(), by: by ?? ownerOf(found.companyId) })
        return append({ type: 'incentive-activated', id, at: now(), by: by ?? ownerOf(found.companyId) })
      }),
    listAgents: (companyId) => later(() => agentsOf(companyId)),
    getAgentRules: (companyId) => later(() => agentRules.find((one) => one.companyId === companyId)),
    listAgentJobs: (companyId) => later(() => agentJobs.filter((job) => job.companyId === companyId)),
    listAgentExceptions: (companyId) => later(() => agentExceptions.filter((one) => one.companyId === companyId)),
    getAgentPeriods: (companyId) => later(() => agentPeriods.find((one) => one.companyId === companyId)),
    getPeopleSide: () => later(() => peopleSide),
    getFinanceFacts: (companyId) => later(() => financeFacts.find((one) => one.companyId === companyId)),
    getPayrollArchive: (query) => later(() => payrollArchiveOf(query.companyId, query.year)),
    getPensionFunds: (companyId) => later(() => pensionFactsOf(companyId)),
    getPensionStatement: (query) => later(() => pensionStatementOf(query.companyId, query.month)),
    listAutonomyEvidence: (companyId) => later(() => autonomyEvidence.filter((one) => one.companyId === companyId)),
    listFailedJobs: (companyId) => later(() => failedJobs.filter((one) => one.companyId === companyId)),
    listInboxHistory: (companyId) => later(() => ({ decided: decidedItems.filter((one) => one.companyId === companyId), automations: automations.filter((one) => one.companyId === companyId) })),
    setAgentEnabled: (companyId, agent, enabled, by) =>
      later(() => {
        const found = agentsOf(companyId).find((one) => one.agent === agent)
        if (!found) return refuse('unknown-agent')
        if (found.risk === 'system') return refuse('part-of-the-system')
        return append({ type: 'agent-enabled', companyId, agent, enabled, at: now(), by: by ?? ownerOf(companyId) })
      }),
    setAgentAutonomy: (companyId, agent, autonomy, by) =>
      later(() => {
        const found = agentsOf(companyId).find((one) => one.agent === agent)
        if (!found) return refuse('unknown-agent')
        // Decisions about a person stay with a person, whatever the autonomy (D.Lgs. 179/2026 art. 41).
        if (found.locked || found.autonomy === 'fixed') return refuse('locked-by-law')
        return append({ type: 'agent-autonomy', companyId, agent, autonomy, at: now(), by: by ?? ownerOf(companyId) })
      }),
    listInbox: (query) =>
      later(() =>
        inboxItems(query.companyId)
          .filter((item) => (!query.status || query.status.includes(item.status)) && (!query.deciderId || item.deciderId === query.deciderId))
          .sort((a, b) => a.due.localeCompare(b.due) || (b.amount ?? 0) - (a.amount ?? 0)),
      ),
    decideInboxItem: (id, decision, by) =>
      later(() => {
        const item = inbox.find((one) => one.id === id)
        if (!item) return refuse('unknown-item')
        if ((view().inbox.get(id) ?? item.status) !== 'pending' && view().inbox.get(id) !== 'correction-asked') return refuse('already-decided')
        return append({ type: 'inbox-decided', id, decision, at: now(), by: by ?? { kind: 'person', id: item.deciderId } })
      }),
    reopenInboxItem: (id, by) =>
      later(() => {
        const item = inbox.find((one) => one.id === id)
        if (!item) return refuse('unknown-item')
        if (!view().inbox.has(id)) return refuse('not-decided')
        return append({ type: 'inbox-reopened', id, at: now(), by: by ?? { kind: 'person', id: item.deciderId } })
      }),
    listAgentActions: (query) =>
      later(() => {
        const rows = [...agentActions.filter((action) => action.companyId === query.companyId), ...view().actions.filter((action) => action.companyId === query.companyId)]
          .filter((action) => (!query.since || action.at >= query.since) && (!query.agent || (action.actor.kind === 'agent' && action.actor.agent === query.agent)))
          .map((action) => {
            const undone = view().undone.has(action.id) || agentActions.some((other) => other.undoes === action.id)
            const canUndo = !undone && action.actor.kind === 'agent' && Boolean(action.undoableUntil && action.undoableUntil > demoNow)
            return { ...action, undone, canUndo }
          })
          .sort((a, b) => b.at.localeCompare(a.at))
        return paged(rows, query)
      }),
    undoAgentAction: (actionId, by) =>
      later(() => {
        const action = agentActions.find((one) => one.id === actionId)
        if (!action) return refuse('unknown-action')
        if (action.actor.kind !== 'agent' || !action.undoableUntil || action.undoableUntil <= demoNow) return refuse('cannot-undo')
        if (view().undone.has(actionId) || agentActions.some((other) => other.undoes === actionId)) return refuse('already-undone')
        return append({ type: 'action-undone', actionId, at: now(), by: by ?? ownerOf(action.companyId) })
      }),
    getStaffBudget: (query) => later(() => staffBudgetOf(query.companyId, query.year)),
    getDocumentArchive: (companyId) =>
      later(() => {
        const archive = documentArchiveOf(companyId)
        return {
          kinds: documentKinds.map((kind) => ({ ...kind, count: archive?.byKind[kind.id] ?? 0 })),
          folders: archive?.byMonth ?? [],
          total: archive ? Object.values(archive.byKind).reduce((sum, count) => sum + count, 0) : 0,
          expiring: archive?.expiring ?? 0,
        }
      }),
    listCompanyDocuments: (query) => later(() => companyDocuments.filter((one) => one.companyId === query.companyId && one.day.startsWith(query.month)).sort((a, b) => b.day.localeCompare(a.day))),
    listNotices: (companyId) => later(() => ({ notices: boardNotices.filter((one) => one.companyId === companyId), archived: archivedNotices[companyId] ?? 0 })),
    remindNotice: (id) =>
      later(() => {
        const notice = boardNotices.find((one) => one.id === id)
        if (!notice) return refuse('unknown-notice')
        if (!notice.unread?.length) return refuse('nobody-to-remind')
        return { ok: true as const, at: now() }
      }),
    getDigest: (companyId) =>
      later(() => {
        const night = agentActions.filter((action) => action.companyId === companyId && action.at >= `${today}T00:00:00+01:00` && action.actor.kind === 'agent' && action.actor.agent !== 'super')
        const items = inboxItems(companyId)
        const stats = inboxStats[companyId]
        const changed = items.filter((item) => item.status !== 'pending' && inbox.find((one) => one.id === item.id)?.status === 'pending').length
        return {
          closedTonight: night.length,
          waiting: items.filter((item) => item.status === 'pending' && item.deciderId === companyOf(companyId).ownerId).length,
          decided: stats.decided + changed,
          automated: stats.automated,
          anomaliesOpen: anomalyList(companyId).filter((anomaly) => anomaly.status !== 'closed').length,
          savingsFound: incentives.filter((one) => one.companyId === companyId && one.status === 'to-activate').reduce((sum, one) => sum + one.benefit, 0),
        }
      }),
  }
}

/** "2026-11-29T07:01:00+01:00": the dataset's times are Italian winter time. */
function italianTime(ms: number) {
  return `${new Date(ms + 3600000).toISOString().slice(0, 19)}+01:00`
}

const shiftHours = (shift: ShiftKind) => ({ morning: 8, afternoon: 8, night: 8, office: 8, day: 8, lunch: 3.5, dinner: 5, split: 8.5, early: 8, late: 8 })[shift]

/** A week of a person's shifts with one service moved: out of a lunch or a dinner (a split keeps the other), into another. */
function moveSlot(shifts: (ShiftKind | null)[], days: string[], from: { date: string; slot: Slot }, to: { date: string; slot: Slot }) {
  const next = [...shifts]
  const out = days.indexOf(from.date)
  const into = days.indexOf(to.date)
  const other = (slot: Slot): Slot => (slot === 'lunch' ? 'dinner' : 'lunch')
  if (out >= 0) next[out] = next[out] === 'split' ? other(from.slot) : next[out] === from.slot ? null : next[out]!
  if (into >= 0) next[into] = next[into] === other(to.slot) ? 'split' : (next[into] ?? to.slot)
  return next
}

/** A week being planned as it stands: its seven days, the draft's rows with the hours, the suggestion as decided. */
type ShiftPlanState = Omit<ShiftPlan, 'draft'> & {
  days: string[]
  draft: { preparedAt: string; confidence: number; rows: { workerId: string; departmentId: string; shifts: (ShiftKind | null)[]; hours: number }[] }
  suggestionState: 'open' | 'applied' | 'ignored'
  published: boolean
  publishedAt?: { at: string; by: ChangeBy }
}

export { createPeopleApi, viewOf }
export type {
  ShiftPlanState,
  CompanySummary, DayPresence, HiringCaseState, DocumentArchiveView, ContractChangeState, ContractorMonth, DecisionResult, EngagementState, ExitState, Digest, Page, PageQuery, PayslipDifference, PeopleApi, PersonFile, ProjectDetail, ShiftWeek, TimesheetRow }
