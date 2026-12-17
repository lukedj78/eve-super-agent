import type { CompanyId } from './people-data'

type Text = { en: string; it: string }
const t = (en: string, it: string): Text => ({ en, it })

/** A role, the people who hold it (by id) or a word for them ("everyone", "nobody"), and how many they are. */
type AdminRole = { id: string; name: Text; holderIds: string[]; holders?: Text; count: number }

/** How far a role sees a field: in full, only an average (protected), not at all, or never (not even its agents). */
type FieldAccess = 'visible' | 'protected' | 'hidden' | 'never'
type FieldPermission = { id: string; field: Text; access: FieldAccess; detail: Text }

/** What an agent reads to do its work, and what it never reads. */
type AgentReading = { agent: 'attendance' | 'payroll' | 'analyst'; reads: Text; never: Text }

type Invitation = { id: string; workerId: string; status: 'to-invite' | 'invited' | 'expired'; detail: Text }

type Delegation = { id: string; headId: string; departmentId: string; scope: Text; when: Text; status: 'active' | 'from'; from?: string }

type AssistantAccess = 'read-and-propose' | 'read-only'
type ConnectedAssistant = { id: string; workerId?: string; name?: string; role: Text; assistant: 'terminal' | 'desktop' | 'editor'; connectedOn: string; lastUse: Text; access: AssistantAccess }

type CustomFieldSetting = { id: string; label: Text; type: Text; where: Text; who: Text }

type AdminSettings = {
  roles: AdminRole[]
  /** The role whose rights the page opens on. */
  openRole: string
  /** What that role may do, area by area. */
  rights: Record<'people' | 'attendance' | 'leave' | 'shifts' | 'expenses' | 'projects' | 'payroll', { see: boolean; change: boolean; approve: boolean }>
  fields: FieldPermission[]
  readings: AgentReading[]
  /** The data processing agreement: its version, who accepted it and when. */
  dpa: { version: string; acceptedBy: string; acceptedOn: string }
  /** When the setup agent proposed the permissions, and who last changed them. */
  permissionsProposed: string
  permissionsChanged: { by: string; on: string }
  access: { employees: { active: number; total: number }; collaborators: { active: number; total: number } }
  invitations: Invitation[]
  invitationRules: { reminder: boolean; newHires: boolean }
  delegations: Delegation[]
  delegationRules: { ownerAfter: boolean; escalate: boolean }
  assistants: ConnectedAssistant[]
  assistantsOn: boolean
  assistantsMax: AssistantAccess
  sso: { protocol: 'saml' | 'oidc'; domain: string; metadata: string; entityId: string; certificate: string; certificateExpires: string; trial: number; enforced: boolean }
  customFields: CustomFieldSetting[]
  mfa: { required: boolean; active: number; total: number; deadline: string; reminder: string }
}

const lumen: AdminSettings = {
  roles: [
    { id: 'administrator', name: t('Administrator', 'Amministratore'), holderIds: ['lumen-andrea-ferri'], count: 1 },
    { id: 'management', name: t('Management and controlling', 'Direzione e controllo di gestione'), holderIds: ['lumen-andrea-ferri'], count: 1 },
    { id: 'department-head', name: t('Department head', 'Responsabile di reparto'), holderIds: ['lumen-sergio-valli', 'lumen-fabio-cortesi', 'lumen-paolo-rinaldi', 'lumen-ivan-bonomi', 'lumen-chiara-rota'], count: 5 },
    { id: 'sales', name: t('Sales', 'Commerciale'), holderIds: ['lumen-marco-riva'], count: 1 },
    { id: 'administration', name: t('Administration', 'Amministrazione'), holderIds: ['lumen-chiara-rota'], count: 1 },
    { id: 'employee', name: t('Employee', 'Dipendente'), holderIds: [], holders: t('everyone', 'tutti'), count: 42 },
    { id: 'auditor', name: t('External auditor', 'Revisore esterno'), holderIds: [], holders: t('nobody', 'nessuno'), count: 0 },
  ],
  openRole: 'department-head',
  rights: {
    people: { see: true, change: true, approve: false },
    attendance: { see: true, change: true, approve: true },
    leave: { see: true, change: false, approve: true },
    shifts: { see: true, change: true, approve: true },
    expenses: { see: true, change: false, approve: true },
    projects: { see: true, change: false, approve: false },
    payroll: { see: false, change: false, approve: false },
  },
  fields: [
    { id: 'hourly-cost', field: t('Individual hourly cost', 'Costo orario individuale'), access: 'protected', detail: t('Sees the average cost by role', 'Vede il costo medio per ruolo') },
    { id: 'pay', field: t('Pay', 'Retribuzione'), access: 'hidden', detail: t('Doesn’t see it', 'Non la vede') },
    { id: 'health', field: t('Health data', 'Dati di salute'), access: 'never', detail: t('Never, not even the agents', 'Mai, neanche gli agenti') },
    { id: 'tax-iban', field: t('Tax code and IBAN', 'Codice fiscale e IBAN'), access: 'hidden', detail: t('Doesn’t see them', 'Non li vede') },
    { id: 'balances', field: t('Holiday balances and hours bank', 'Saldi di ferie e banca ore'), access: 'visible', detail: t('Sees them for their department', 'Li vede per il suo reparto') },
  ],
  readings: [
    { agent: 'attendance', reads: t('clock-ins, shifts, holidays, the department’s rules', 'timbrature, turni, ferie, regole del reparto'), never: t('pay, health', 'retribuzioni, salute') },
    { agent: 'payroll', reads: t('contract, attendance, payslip items', 'contratto, presenze, voci del cedolino'), never: t('diagnoses, personal documents', 'diagnosi, documenti personali') },
    { agent: 'analyst', reads: t('figures by department', 'dati aggregati per reparto'), never: t('single people, health', 'singole persone, salute') },
  ],
  dpa: { version: '2.1', acceptedBy: 'lumen-andrea-ferri', acceptedOn: '2026-10-14' },
  permissionsProposed: '2026-10-14',
  permissionsChanged: { by: 'lumen-andrea-ferri', on: '2026-11-02' },
  access: { employees: { active: 40, total: 42 }, collaborators: { active: 22, total: 23 } },
  invitations: [
    { id: 'inv-sara', workerId: 'lumen-sara-colombo', status: 'to-invite', detail: t('employee from 1/12 · invite by Mon 30/11', 'dipendente dal 1/12 · invito entro lun 30/11') },
    { id: 'inv-mirko', workerId: 'lumen-mirko-bonfanti', status: 'invited', detail: t('on call · invited on 24/11, no answer yet', 'a chiamata · invitato il 24/11, ancora senza risposta') },
    { id: 'inv-luca', workerId: 'lumen-luca-pesenti', status: 'invited', detail: t('a new phone · invited again on 26/11', 'telefono nuovo · invitato di nuovo il 26/11') },
    { id: 'inv-giorgio', workerId: 'lumen-giorgio-mazzoleni', status: 'expired', detail: t('invite expired on 20/11 · leaving on 30/11', 'invito scaduto il 20/11 · esce il 30/11') },
  ],
  invitationRules: { reminder: true, newHires: true },
  delegations: [
    { id: 'del-assembly', headId: 'lumen-sergio-valli', departmentId: 'assembly', scope: t('Holiday and leave · overtime up to 8 hours a month · expenses up to €300', 'Ferie e permessi · straordinari fino a 8 ore al mese · spese fino a 300 €'), when: t('always', 'sempre'), status: 'active' },
    { id: 'del-quality', headId: 'lumen-paolo-rinaldi', departmentId: 'quality', scope: t('Holiday and leave · expenses up to €300', 'Ferie e permessi · spese fino a 300 €'), when: t('always', 'sempre'), status: 'active' },
    { id: 'del-warehouse', headId: 'lumen-ivan-bonomi', departmentId: 'warehouse', scope: t('Holiday and leave · expenses up to €200', 'Ferie e permessi · spese fino a 200 €'), when: t('always', 'sempre'), status: 'active' },
    { id: 'del-offices', headId: 'lumen-marco-riva', departmentId: 'offices', scope: t('Expenses up to €500 in place of Chiara Rota', 'Spese fino a 500 € al posto di Chiara Rota'), when: t('21/12 – 6/1', '21/12 – 6/1'), status: 'from', from: '21/12' },
    { id: 'del-machining', headId: 'lumen-fabio-cortesi', departmentId: 'machining', scope: t('Holiday and leave · shift swaps · overtime up to 8 hours a month · expenses up to €300', 'Ferie e permessi · scambi di turno · straordinari fino a 8 ore al mese · spese fino a 300 €'), when: t('from 27/11', 'dal 27/11'), status: 'active' },
  ],
  delegationRules: { ownerAfter: true, escalate: true },
  assistants: [
    { id: 'as-ferri', workerId: 'lumen-andrea-ferri', role: t('Owner', 'Titolare'), assistant: 'terminal', connectedOn: '12/11', lastUse: t('today 9:12', 'oggi 9:12'), access: 'read-and-propose' },
    { id: 'as-rota', workerId: 'lumen-chiara-rota', role: t('HR', 'HR'), assistant: 'desktop', connectedOn: '3/11', lastUse: t('yesterday 17:40', 'ieri 17:40'), access: 'read-only' },
    { id: 'as-marelli', name: 'Elena Marelli', role: t('Consultant', 'Consulente'), assistant: 'editor', connectedOn: '20/10', lastUse: t('yesterday 11:05', 'ieri 11:05'), access: 'read-and-propose' },
  ],
  assistantsOn: true,
  assistantsMax: 'read-and-propose',
  sso: { protocol: 'saml', domain: 'officinelumen.it', metadata: 'https://login.officinelumen.it/saml/metadata', entityId: 'people-demo-officinelumen', certificate: 'certificato-idp.pem', certificateExpires: '30/09/2028', trial: 3, enforced: false },
  customFields: [
    { id: 'shoe-size', label: t('Shoe size', 'Taglia scarpe'), type: t('List · 36–48', 'Elenco · 36–48'), where: t('Person’s record', 'Scheda persona'), who: t('HR, department heads', 'HR, responsabili') },
    { id: 'forklift', label: t('Forklift licence', 'Patentino carrellista'), type: t('Expiry date', 'Data di scadenza'), where: t('Record · Compliance', 'Scheda · Conformità'), who: t('HR, Compliance agent', 'HR, Agente conformità') },
    { id: 'locker', label: t('Locker number', 'Numero dell’armadietto'), type: t('Number', 'Numero'), where: t('Person’s record', 'Scheda persona'), who: t('HR', 'HR') },
    { id: 'shift', label: t('Preferred shift', 'Turno preferito'), type: t('Morning, afternoon, night', 'Mattina, pomeriggio, notte'), where: t('Shifts', 'Turni'), who: t('Department heads, Shifts agent', 'Responsabili, Agente turni') },
  ],
  mfa: { required: true, active: 38, total: 42, deadline: '4/12', reminder: '5/12' },
}

const adminSettings: Partial<Record<CompanyId, AdminSettings>> = { lumen }

export { adminSettings }
export type { AdminRole, AdminSettings, AgentReading, AssistantAccess, ConnectedAssistant, CustomFieldSetting, Delegation, FieldAccess, FieldPermission, Invitation }
