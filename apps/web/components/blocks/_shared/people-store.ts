import type { DocumentDecision } from './people-contractors'
import type { Autonomy, AgentId, CompanyId, LeaveRequest, PayMonth, TimeEntry } from './people-data'

/** Who made a change: a person (by id, or "advisor" for the company's labour consultant) or an agent. */
type ChangeBy = { kind: 'person'; id: string } | { kind: 'agent'; agent: AgentId }
type Decision = 'approved' | 'rejected' | 'correction-asked'

/** One change. Each carries when it happened (`at`, ISO) and who made it. */
type Change = { at: string; by: ChangeBy } & (
  | { type: 'inbox-decided'; id: string; decision: Decision }
  /** A decision taken back by the person who took it, at once: the item waits for them again. */
  | { type: 'inbox-reopened'; id: string }
  | { type: 'anomaly-resolved'; id: string; accepted: boolean }
  | { type: 'leave-requested'; request: LeaveRequest }
  | { type: 'leave-decided'; id: string; decision: 'approved' | 'rejected' }
  | { type: 'expense-decided'; id: string; decision: Decision }
  | { type: 'expense-assigned'; id: string; projectId: string | undefined }
  | { type: 'time-entry-added'; entry: TimeEntry }
  | { type: 'agent-enabled'; companyId: CompanyId; agent: AgentId; enabled: boolean }
  | { type: 'agent-autonomy'; companyId: CompanyId; agent: AgentId; autonomy: Autonomy }
  | { type: 'action-undone'; actionId: string }
  | { type: 'incentive-activated'; id: string }
  | { type: 'payroll-approved'; companyId: CompanyId; month: PayMonth }
  | { type: 'payroll-paid'; companyId: CompanyId; month: PayMonth }
  | { type: 'shifts-published'; companyId: CompanyId; week: string }
  /** The shifts agent's suggestion on a draft, applied or set aside by the person. */
  | { type: 'shift-suggestion-decided'; companyId: CompanyId; id: string; applied: boolean }
  | { type: 'shift-swap-decided'; companyId: CompanyId; id: string; decision: 'approved' | 'rejected' }
  | { type: 'contractor-document-decided'; id: string; decision: DocumentDecision }
  | { type: 'contractor-transfers-prepared'; companyId: CompanyId; month: PayMonth }
  | { type: 'engagement-notice-sent'; id: string }
  | { type: 'contract-change-sent'; id: string }
  | { type: 'employment-closed'; workerId: string }
  | { type: 'hire-notice-filed'; workerId: string }
)

type PeopleState = { company: CompanyId; changes: Change[] }

/** Where a template keeps the demo in sessionStorage. */
const PEOPLE_STORAGE_KEY = 'people:demo'
const companyIds: CompanyId[] = ['lumen', 'faro', 'sette-archi', 'altea']

/** The demo as it starts: Officine Lumen, nothing changed yet. */
function initialState(company: CompanyId = 'lumen'): PeopleState {
  return { company, changes: [] }
}

type PeopleStore = {
  get: () => PeopleState
  /** The state the server renders with, before a saved one loads. */
  initial: () => PeopleState
  /** Switches the company every open block shows. */
  setCompany: (company: CompanyId) => void
  /** Appends a change. */
  append: (change: Change) => void
  /** Puts back the state saved in this tab, if there is one. */
  load: () => void
  /** Back to the start: the first company and no changes, saved state removed. */
  reset: () => void
  subscribe: (listener: () => void) => () => void
}

function isState(value: unknown): value is PeopleState {
  if (!value || typeof value !== 'object') return false
  const state = value as Partial<PeopleState>
  return typeof state.company === 'string' && companyIds.includes(state.company as CompanyId) && Array.isArray(state.changes)
}

function createPeopleStore(start: PeopleState = initialState(), persist?: string): PeopleStore {
  let state = start
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((listener) => listener())
  const save = () => {
    if (!persist) return
    try {
      sessionStorage.setItem(persist, JSON.stringify(state))
    } catch {
      // Storage may be off; the demo still lives while the page is open.
    }
  }
  const replace = (next: PeopleState) => {
    state = next
    save()
    emit()
  }
  return {
    get: () => state,
    initial: () => start,
    setCompany(company) {
      if (company !== state.company) replace({ ...state, company })
    },
    append(change) {
      replace({ ...state, changes: [...state.changes, change] })
    },
    load() {
      if (!persist) return
      try {
        const saved = sessionStorage.getItem(persist)
        const parsed: unknown = saved ? JSON.parse(saved) : undefined
        if (isState(parsed)) {
          state = parsed
          emit()
        }
      } catch {
        // A state that can't be read starts over.
      }
    },
    reset() {
      state = start
      if (persist) {
        try {
          sessionStorage.removeItem(persist)
        } catch {
          // Nothing saved to remove.
        }
      }
      emit()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export { companyIds, createPeopleStore, initialState, PEOPLE_STORAGE_KEY }
export type { Change, ChangeBy, Decision, PeopleState, PeopleStore }
