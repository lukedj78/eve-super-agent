import type { CompanyId, Deadline, Text } from './people-data'

const t = (en: string, it: string): Text => ({ en, it })

/** What a case is about: a new hire, a change of the contract, the end of an employment. */
type CaseKind = 'hire' | 'change' | 'exit'
/** Where a case stands, said in a badge: a draft to finish, to sign, signed, or filed with the authority. */
type CaseState = 'draft' | 'to-sign' | 'signed' | 'filed' | 'confirmed'

type HiringCase = {
  id: string
  companyId: CompanyId
  kind: CaseKind
  /** The person's record when there is one; a candidate whose file is not open yet is told by name. */
  workerId?: string
  name?: string
  role: Text
  department: Text
  /** The contract in a line: "Open-ended", with the level and the start under it. */
  contract: Text
  detail: Text
  /** The step the case is at, out of `steps`. */
  step: Text
  at: number
  steps: number
  state: CaseState
  /** The next date that matters, what it is, and who decides. */
  next: { what: Text; on: string }
  deciderId: string
  /** The deadline the case reads from the dataset's own (a Unilav), when there is one. */
  deadlineId?: string
}

const hiringCases: HiringCase[] = [
  {
    id: 'case-lumen-colombo',
    companyId: 'lumen',
    kind: 'hire',
    workerId: 'lumen-sara-colombo',
    role: t('CNC operator', 'Operatrice CNC'),
    department: t('Machining', 'Lavorazioni meccaniche'),
    contract: t('Open-ended', 'Tempo indeterminato'),
    detail: t('C2 · from Tue 1/12', 'C2 · dal mar 1/12'),
    step: t('Onboarding', 'Onboarding'),
    at: 6,
    steps: 7,
    state: 'signed',
    next: { what: t('Unilav by', 'Unilav entro'), on: '2026-11-30' },
    deciderId: 'advisor',
    deadlineId: 'dl-lumen-colombo-unilav',
  },
  {
    id: 'case-lumen-pellicioli',
    companyId: 'lumen',
    kind: 'hire',
    name: 'Enrico Pellicioli',
    role: t('Warehouse worker', 'Magazziniere'),
    department: t('Warehouse and shipping', 'Magazzino e spedizioni'),
    contract: t('Fixed-term', 'Tempo determinato'),
    detail: t('6 months · from Mon 18/1', '6 mesi · dal lun 18/1'),
    step: t('Cost', 'Costo'),
    at: 2,
    steps: 7,
    state: 'draft',
    next: { what: t('Confirm by', 'Conferma entro'), on: '2026-12-04' },
    deciderId: 'lumen-andrea-ferri',
  },
  {
    id: 'case-lumen-mazzucchelli',
    companyId: 'lumen',
    kind: 'hire',
    name: 'Gabriele Mazzucchelli',
    role: t('Welder', 'Saldatore'),
    department: t('Assembly', 'Montaggio'),
    contract: t('Open-ended', 'Tempo indeterminato'),
    detail: t('C2 · from Mon 14/12', 'C2 · dal lun 14/12'),
    step: t('Onboarding', 'Onboarding'),
    at: 6,
    steps: 7,
    state: 'filed',
    next: { what: t('First day', 'Primo giorno'), on: '2026-12-14' },
    deciderId: 'lumen-chiara-rota',
  },
  {
    id: 'case-lumen-pasinetti',
    companyId: 'lumen',
    kind: 'hire',
    name: 'Elisa Pasinetti',
    role: t('Purchasing clerk', 'Impiegata acquisti'),
    department: t('Offices', 'Uffici'),
    contract: t('Open-ended', 'Tempo indeterminato'),
    detail: t('C1 · from Mon 11/1', 'C1 · dal lun 11/1'),
    step: t('Signature', 'Firma'),
    at: 5,
    steps: 7,
    state: 'to-sign',
    next: { what: t('Signature by', 'Firma entro'), on: '2026-12-18' },
    deciderId: 'lumen-andrea-ferri',
  },
  {
    id: 'case-lumen-gritti',
    companyId: 'lumen',
    kind: 'change',
    workerId: 'lumen-matteo-gritti',
    role: t('Turner', 'Tornitore'),
    department: t('Machining', 'Lavorazioni meccaniche'),
    contract: t('Extension of the fixed term', 'Proroga del tempo determinato'),
    detail: t('to 15/12/2027 · second extension', 'al 15/12/2027 · seconda proroga'),
    step: t('Agreement', 'Accordo'),
    at: 3,
    steps: 5,
    state: 'draft',
    next: { what: t('Contract ends', 'Il contratto scade'), on: '2026-12-15' },
    deciderId: 'lumen-andrea-ferri',
  },
  {
    id: 'case-lumen-moretti',
    companyId: 'lumen',
    kind: 'change',
    workerId: 'lumen-federica-moretti',
    role: t('Accounts clerk', 'Impiegata amministrativa'),
    department: t('Offices', 'Uffici'),
    contract: t('Part-time at 75%', 'Part-time al 75%'),
    detail: t('8:00–14:00 · from Tue 1/12', '8:00–14:00 · dal mar 1/12'),
    step: t('Signature', 'Firma'),
    at: 4,
    steps: 5,
    state: 'to-sign',
    next: { what: t('Signature by', 'Firma entro'), on: '2026-11-30' },
    deciderId: 'lumen-andrea-ferri',
  },
  {
    id: 'case-lumen-pesenti',
    companyId: 'lumen',
    kind: 'change',
    workerId: 'lumen-luca-pesenti',
    role: t('CNC operator', 'Operatore CNC'),
    department: t('Machining', 'Lavorazioni meccaniche'),
    contract: t('Change of level', 'Passaggio di livello'),
    detail: t('to C3 · from Fri 1/1', 'a C3 · dal ven 1/1'),
    step: t('Values', 'Valori'),
    at: 2,
    steps: 5,
    state: 'draft',
    next: { what: t('Decide by', 'Decidi entro'), on: '2026-12-18' },
    deciderId: 'lumen-chiara-rota',
  },
  {
    id: 'case-lumen-mazzoleni',
    companyId: 'lumen',
    kind: 'exit',
    workerId: 'lumen-giorgio-mazzoleni',
    role: t('Machine operator', 'Operatore di macchine'),
    department: t('Machining', 'Lavorazioni meccaniche'),
    contract: t('Resignation', 'Dimissioni'),
    detail: t('last day Mon 30/11', 'ultimo giorno lun 30/11'),
    step: t('Filing', 'Comunicazione'),
    at: 5,
    steps: 6,
    state: 'confirmed',
    next: { what: t('Unilav by', 'Unilav entro'), on: '2026-12-05' },
    deciderId: 'advisor',
    deadlineId: 'dl-lumen-mazzoleni-unilav',
  },
]

type TemplateGroup = 'contracts' | 'letters' | 'clauses' | 'attachments'

/** A model of the library: its version, the day it was last updated and who approved it. */
type HiringTemplate = {
  id: string
  companyId: CompanyId
  group: TemplateGroup
  name: Text
  detail: Text
  version: number
  /** A draft of a newer version waiting for its approval. */
  draft?: boolean
  updatedOn: string
  approvedBy: string
  /** How many contracts, changes or hires carry it; `kind` says what it counts. */
  used: number
  usedAs: 'contracts' | 'changes' | 'engagements' | 'attached'
  /** The version the signed contracts use, when a draft is newer. */
  usedVersion?: number
}

const hiringTemplates: HiringTemplate[] = [
  { id: 'tpl-open-ended', companyId: 'lumen', group: 'contracts', name: t('Open-ended', 'Tempo indeterminato'), detail: t('CCNL Metalworking industry · C011', 'CCNL Metalmeccanico industria · C011'), version: 6, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 29, usedAs: 'contracts' },
  { id: 'tpl-fixed-term', companyId: 'lumen', group: 'contracts', name: t('Fixed-term', 'Tempo determinato'), detail: t('CCNL Metalworking industry · C011', 'CCNL Metalmeccanico industria · C011'), version: 5, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 6, usedAs: 'contracts' },
  { id: 'tpl-apprentice', companyId: 'lumen', group: 'contracts', name: t('Professional apprenticeship', 'Apprendistato professionalizzante'), detail: t('CCNL Metalworking industry · C011', 'CCNL Metalmeccanico industria · C011'), version: 3, updatedOn: '2026-05-14', approvedBy: 'advisor', used: 2, usedAs: 'contracts' },
  { id: 'tpl-part-time', companyId: 'lumen', group: 'contracts', name: t('Horizontal part-time', 'Part-time orizzontale'), detail: t('CCNL Metalworking industry · C011', 'CCNL Metalmeccanico industria · C011'), version: 4, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 5, usedAs: 'contracts' },
  { id: 'tpl-coordinated', companyId: 'lumen', group: 'contracts', name: t('Coordinated and continuous collaboration', 'Collaborazione coordinata e continuativa'), detail: t('No CCNL · fee by project', 'Senza CCNL · compenso a progetto'), version: 2, updatedOn: '2026-06-21', approvedBy: 'advisor', used: 1, usedAs: 'engagements' },
  { id: 'tpl-raise', companyId: 'lumen', group: 'letters', name: t('Raise or superminimum', 'Aumento o superminimo'), detail: t('Agreement changing the pay', 'Accordo di variazione della retribuzione'), version: 3, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 12, usedAs: 'changes' },
  { id: 'tpl-level', companyId: 'lumen', group: 'letters', name: t('Change of level', 'Passaggio di livello'), detail: t('Letter with the new level and the CCNL minimum', 'Lettera con il nuovo livello e il minimo del CCNL'), version: 4, updatedOn: '2026-06-01', approvedBy: 'advisor', used: 7, usedAs: 'changes' },
  { id: 'tpl-to-part-time', companyId: 'lumen', group: 'letters', name: t('Switch to part-time', 'Trasformazione in part-time'), detail: t('Agreement with the worker’s written consent', 'Accordo con il consenso scritto del lavoratore'), version: 3, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 3, usedAs: 'changes' },
  { id: 'tpl-extension', companyId: 'lumen', group: 'letters', name: t('Extension of the fixed term', 'Proroga del tempo determinato'), detail: t('Checks the 24-month limit and the 4 extensions', 'Controlla il limite di 24 mesi e di 4 proroghe'), version: 2, updatedOn: '2026-05-14', approvedBy: 'advisor', used: 4, usedAs: 'changes' },
  { id: 'tpl-site', companyId: 'lumen', group: 'letters', name: t('Change of site or duties', 'Cambio di sede o di mansione'), detail: t('With the reason and the new level, if it changes', 'Con motivazione e nuovo livello, se cambia'), version: 2, updatedOn: '2026-05-14', approvedBy: 'lumen-chiara-rota', used: 2, usedAs: 'changes' },
  { id: 'tpl-non-compete', companyId: 'lumen', group: 'clauses', name: t('Non-compete', 'Patto di non concorrenza'), detail: t('Length, scope and fee written in the contract', 'Durata, ambito e corrispettivo scritti nel contratto'), version: 4, draft: true, usedVersion: 3, updatedOn: '2026-11-26', approvedBy: 'advisor', used: 4, usedAs: 'contracts' },
  { id: 'tpl-confidentiality', companyId: 'lumen', group: 'clauses', name: t('Confidentiality', 'Riservatezza'), detail: t('Drawings and machine programs', 'Disegni e programmi delle macchine'), version: 5, updatedOn: '2026-10-12', approvedBy: 'lumen-andrea-ferri', used: 38, usedAs: 'contracts' },
  { id: 'tpl-probation', companyId: 'lumen', group: 'clauses', name: t('Probation', 'Patto di prova'), detail: t('Length by level under the CCNL, in writing', 'Durata per livello secondo il CCNL, in forma scritta'), version: 4, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 11, usedAs: 'contracts' },
  { id: 'tpl-transfer', companyId: 'lumen', group: 'clauses', name: t('Transfers and missions', 'Trasferta e missioni'), detail: t('Allowance and refunds away from the Bergamo site', 'Indennità e rimborsi fuori dalla sede di Bergamo'), version: 2, updatedOn: '2026-05-14', approvedBy: 'lumen-chiara-rota', used: 9, usedAs: 'contracts' },
  { id: 'tpl-privacy', companyId: 'lumen', group: 'attachments', name: t('Privacy notice for employees', 'Informativa privacy per i dipendenti'), detail: t('Notice', 'Informativa'), version: 4, updatedOn: '2026-10-12', approvedBy: 'advisor', used: 42, usedAs: 'attached' },
  { id: 'tpl-agents', companyId: 'lumen', group: 'attachments', name: t('Notice on People’s agents and remote checks', 'Informativa su agenti di People e controlli a distanza'), detail: t('Notice', 'Informativa'), version: 2, updatedOn: '2026-10-12', approvedBy: 'advisor', used: 42, usedAs: 'attached' },
  { id: 'tpl-rules', companyId: 'lumen', group: 'attachments', name: t('Company rules', 'Regolamento aziendale'), detail: t('Rules', 'Regolamento'), version: 6, updatedOn: '2026-09-03', approvedBy: 'lumen-andrea-ferri', used: 42, usedAs: 'attached' },
  { id: 'tpl-devices', companyId: 'lumen', group: 'attachments', name: t('Rules for the use of devices', 'Regolamento per l’uso dei device'), detail: t('Rules', 'Regolamento'), version: 3, updatedOn: '2026-05-14', approvedBy: 'lumen-chiara-rota', used: 27, usedAs: 'attached' },
  { id: 'tpl-tfr', companyId: 'lumen', group: 'attachments', name: t('Severance pay (TFR) and deductions form', 'Modulo TFR e detrazioni'), detail: t('Form to fill in and sign', 'Modulo da compilare e firmare'), version: 2, updatedOn: '2026-09-03', approvedBy: 'advisor', used: 6, usedAs: 'attached' },
]

/** The levels of the metalworking CCNL a new hire can be placed on, each with the duties it covers. */
type CcnlLevelDuty = { level: string; name: Text; duties: Text[] }

const metalworkingLevels: CcnlLevelDuty[] = [
  { level: 'D2', name: t('machine hand', 'addetto macchine'), duties: [t('Machine attendant', 'Addetto a macchine'), t('Warehouse worker', 'Magazziniere')] },
  { level: 'C1', name: t('qualified worker', 'operaio qualificato'), duties: [t('Machine tool operator', 'Operatore di macchine utensili'), t('Quality inspector', 'Controllista di qualità')] },
  { level: 'C2', name: t('specialised worker', 'operaio specializzato'), duties: [t('CNC operator on 5 axes', 'Operatrice CNC a 5 assi'), t('Machining centre operator', 'Conduttrice di centri di lavoro'), t('Machine tool setter', 'Attrezzatrice di macchine utensili'), t('Quality inspector', 'Controllista di qualità')] },
  { level: 'C3', name: t('skilled CNC operator', 'conduttrice CNC autonoma'), duties: [t('Autonomous CNC operator', 'Operatrice CNC autonoma'), t('Production line leader', 'Capo linea di produzione')] },
  { level: 'B1', name: t('process technician', 'tecnico di processo'), duties: [t('Process technician', 'Tecnico di processo'), t('Programmer of machine tools', 'Programmatore di macchine utensili')] },
]

/**
 * A hire's onboarding as the board counts it (F6): the steps before the first day (notices, badge and safety gear
 * done; the diploma not yet; the Unilav, the visit and the training as their deadlines say), the first days still to
 * come, and the first month's other activities (`later`). The checklist and the page's head say the same count.
 */
const onboardingLater = 5
function onboardingTally(deadlines: Deadline[], hasProbation: boolean) {
  const kinds = ['unilav-hire', 'medical-visit', 'safety-training']
  const tracked = deadlines.filter((one) => kinds.includes(one.kind))
  const done = 3 + tracked.filter((one) => one.status === 'done').length
  const all = 4 + tracked.length + 2 + (hasProbation ? 1 : 0) + onboardingLater
  return { done, all, later: onboardingLater }
}

export { hiringCases, hiringTemplates, metalworkingLevels, onboardingTally }
export type { CaseKind, CaseState, CcnlLevelDuty, HiringCase, HiringTemplate, TemplateGroup }
