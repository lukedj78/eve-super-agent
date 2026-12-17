import type { AgentId } from './people-data'

type Text = { en: string; it: string }
const t = (en: string, it: string): Text => ({ en, it })

/** What a step of the employment changed: the level, the pay, the job or the site, a bonus, the contract. */
type EmploymentEventKind = 'level' | 'pay' | 'role-and-site' | 'bonus' | 'contract'

/** One step of an employment, never edited: a correction is a new step. `decidedBy` is a worker's id. */
type EmploymentEvent = {
  id: string
  workerId: string
  on: string
  kind: EmploymentEventKind
  /** What happened; the hire and the level change are said from the person's own data. */
  what: 'hire' | 'probation-passed' | 'level-change' | 'department-change' | 'welfare-credit' | 'above-minimum'
  decidedBy: string
  /** The document that proves it, by its title. */
  document: Text
  /** A credit or a bonus, in euros. */
  amount?: number
  /** For a change of department: where from, where to, and the team and site it ends in. */
  move?: { from: string; to: string; team: string; site: string }
}

const employmentEvents: EmploymentEvent[] = [
  { id: 'ev-pesenti-above', workerId: 'lumen-luca-pesenti', on: '2026-02-02', kind: 'pay', what: 'above-minimum', decidedBy: 'lumen-andrea-ferri', document: t('Hiring letter', 'Lettera di assunzione') },
  { id: 'ev-pesenti-hire', workerId: 'lumen-luca-pesenti', on: '2026-02-02', kind: 'level', what: 'hire', decidedBy: 'lumen-andrea-ferri', document: t('Signed contract', 'Contratto firmato') },
  { id: 'ev-pesenti-welfare', workerId: 'lumen-luca-pesenti', on: '2026-02-16', kind: 'bonus', what: 'welfare-credit', decidedBy: 'lumen-andrea-ferri', document: t('Welfare credit letter', 'Lettera di assegnazione welfare'), amount: 200 },
  {
    id: 'ev-pesenti-move',
    workerId: 'lumen-luca-pesenti',
    on: '2026-03-16',
    kind: 'role-and-site',
    what: 'department-change',
    decidedBy: 'lumen-chiara-rota',
    document: t('Assignment notice', 'Comunicazione di assegnazione'),
    move: { from: 'assembly', to: 'machining', team: 'A', site: 'Bergamo, via Stezzano 14' },
  },
  { id: 'ev-pesenti-probation', workerId: 'lumen-luca-pesenti', on: '2026-04-02', kind: 'contract', what: 'probation-passed', decidedBy: 'lumen-andrea-ferri', document: t('Confirmation letter', 'Lettera di conferma') },
  { id: 'ev-pesenti-level', workerId: 'lumen-luca-pesenti', on: '2026-11-01', kind: 'level', what: 'level-change', decidedBy: 'lumen-andrea-ferri', document: t('Level change letter', 'Lettera di passaggio di livello') },
]

/** Where a document stands: what the board's status badge says. */
type PersonDocumentStatus = 'delivered' | 'read' | 'signed' | 'valid' | 'fit' | 'expiring'

/**
 * One of a person's documents. `kept`: in legal storage with its time stamp (payslips, contracts, certificates, ten
 * years), or a working copy deleted when the employment ends (identity documents). `readBy`: the agent that read it,
 * how sure; or `uploadedBy`, the person who uploaded a document nobody needed to read.
 */
type PersonDocument = {
  id: string
  workerId: string
  title: Text
  /** The document's day, or what it says about time: "valid until 03/2031", "fit · visit 01/2028". */
  date?: string
  expires?: string
  nextVisit?: string
  status: PersonDocumentStatus
  kept: { kind: 'stored'; stampedOn: string; until: number } | { kind: 'working-copy' }
  readBy?: { agent: AgentId; confidence: number; verified: boolean }
  uploadedBy?: string
  /** Its Italian name is feminine, and so is its status ("Letta"). */
  feminine?: boolean
}

const personDocuments: PersonDocument[] = [
  { id: 'doc-pesenti-payslip-10', workerId: 'lumen-luca-pesenti', title: t('October 2026 payslip', 'Cedolino di ottobre 2026'), date: '2026-11-12', status: 'delivered', kept: { kind: 'stored', stampedOn: '2026-11-12', until: 2036 }, readBy: { agent: 'payroll', confidence: 0.99, verified: true } },
  { id: 'doc-pesenti-id', workerId: 'lumen-luca-pesenti', title: t('Identity card', 'Carta d’identità'), expires: '2031-03', status: 'read', feminine: true, kept: { kind: 'working-copy' }, readBy: { agent: 'documents', confidence: 0.98, verified: true } },
  { id: 'doc-pesenti-tax-code', workerId: 'lumen-luca-pesenti', title: t('Tax code card', 'Codice fiscale'), status: 'read', kept: { kind: 'working-copy' }, readBy: { agent: 'documents', confidence: 0.99, verified: true } },
  { id: 'doc-pesenti-level', workerId: 'lumen-luca-pesenti', title: t('Level change letter', 'Lettera di passaggio di livello'), date: '2026-10-21', status: 'signed', kept: { kind: 'stored', stampedOn: '2026-10-21', until: 2036 }, uploadedBy: 'lumen-chiara-rota' },
  { id: 'doc-pesenti-contract', workerId: 'lumen-luca-pesenti', title: t('Signed contract', 'Contratto firmato'), date: '2026-02-02', status: 'signed', kept: { kind: 'stored', stampedOn: '2026-02-02', until: 2036 }, uploadedBy: 'lumen-chiara-rota' },
  { id: 'doc-pesenti-training', workerId: 'lumen-luca-pesenti', title: t('General safety training', 'Formazione generale'), date: '2026-02-03', status: 'valid', kept: { kind: 'stored', stampedOn: '2026-02-03', until: 2036 }, readBy: { agent: 'documents', confidence: 0.96, verified: true } },
  { id: 'doc-pesenti-fitness', workerId: 'lumen-luca-pesenti', title: t('Fitness for the job', 'Idoneità alla mansione'), nextVisit: '2028-01', status: 'fit', kept: { kind: 'stored', stampedOn: '2026-01-29', until: 2036 }, readBy: { agent: 'documents', confidence: 0.94, verified: true } },
  { id: 'doc-pesenti-licence', workerId: 'lumen-luca-pesenti', title: t('Forklift licence', 'Patentino carrellista'), expires: '2026-12-18', status: 'expiring', kept: { kind: 'stored', stampedOn: '2026-02-03', until: 2036 }, readBy: { agent: 'documents', confidence: 0.97, verified: true } },
]

/** Where a person lives, read from their identity card. */
const residences: Record<string, { street: string; city: string }> = {
  'lumen-luca-pesenti': { street: 'via Borgo Palazzo 118', city: 'Bergamo' },
}

/** The fields a company adds to its records, and each person's value. */
type CustomField = { id: string; label: Text }
const customFields: Record<string, CustomField[]> = {
  lumen: [{ id: 'shoe-size', label: t('Shoe size', 'Taglia scarpe') }],
}
const customValues: Record<string, Record<string, string>> = {
  'lumen-luca-pesenti': { 'shoe-size': '43' },
}

/** A special case on an employment: a disciplinary charge, a dispute, a dismissal. None is open in the demo. */
type EmploymentCase = { id: string; workerId: string; kind: 'disciplinary' | 'dispute' | 'dismissal'; openedOn: string; decidedBy: string }
const employmentCases: EmploymentCase[] = []

/** How a recurring item of the payslip comes round, beside its amount in people-data.ts (or none, for a yearly one). */
type RecurringItem = { workerId: string; id: 'attendance-bonus' | 'result-bonus' | 'transport-allowance'; label: Text; rhythm: Text }
const recurringItems: RecurringItem[] = [
  { workerId: 'lumen-luca-pesenti', id: 'attendance-bonus', label: t('Attendance bonus', 'Premio presenza'), rhythm: t('Every month · since 02/02/2026', 'Ogni mese · dal 02/02/2026') },
  { workerId: 'lumen-luca-pesenti', id: 'result-bonus', label: t('Result bonus (MBO)', 'Premio di risultato (MBO)'), rhythm: t('Twice a year · June and December · department goals', 'Semestrale · giugno e dicembre · obiettivi di reparto') },
  { workerId: 'lumen-luca-pesenti', id: 'transport-allowance', label: t('Transport allowance', 'Buono trasporto'), rhythm: t('Every month · tax-free up to €258.23 a year', 'Ogni mese · esente fino a 258,23 € l’anno') },
]

/** What the company has handed a person: a badge, protective equipment, a device; with the day it was handed over. */
type HandedItem = { workerId: string; id: string; label: Text; detail: Text; since: string }
const handedItems: HandedItem[] = [
  { workerId: 'lumen-luca-pesenti', id: 'badge', label: t('Entrance badge', 'Badge d’ingresso'), detail: t('No. 0412 · clocks in at the Bergamo gate', 'n. 0412 · timbra all’ingresso di Bergamo'), since: '2026-02-02' },
  { workerId: 'lumen-luca-pesenti', id: 'ppe', label: t('Protective equipment', 'Dispositivi di protezione'), detail: t('Safety shoes size 43, gloves, goggles', 'Scarpe antinfortunistiche taglia 43, guanti, occhiali'), since: '2026-02-03' },
]

export { customFields, handedItems, customValues, employmentCases, employmentEvents, personDocuments, recurringItems, residences }
export type { CustomField, HandedItem, EmploymentCase, EmploymentEvent, EmploymentEventKind, PersonDocument, PersonDocumentStatus, RecurringItem }
