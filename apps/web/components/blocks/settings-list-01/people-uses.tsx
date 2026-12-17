'use client'

// Four uses of the settings list with People's data (block-patterns.md, settings-list-01): the leave policy
// (time-off-policy-01), the payroll's automations (payroll-settings-automation-01), how payslips reach people
// (payroll-settings-delivery-01) and the monthly accruals (payroll-settings-accruals-01). Each one maps the API's
// answer to rows; the policy's own figures (closure, notice, cover) aren't in the dataset and live here.
import { useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import { useBlockLang } from '../_shared/block-lang'
import { usePeopleAnswer } from '../_shared/people-context'
import { ccnls, companyOf, type CompanyId } from '../_shared/people-data'
import { peopleWords } from '../_shared/people-words'
import { SettingsList, type SettingRow } from './settings-list'
import { said } from './uses-words'

/** An agent's mark: two letters of its trade ("Agente paghe" → "Pa", "Payroll agent" → "Pa"). */
const markOf = (name: string) => {
  const trade = name.split(' ').find((word) => !/^agent[ei]?$/i.test(word)) ?? name
  return trade.slice(0, 1).toUpperCase() + trade.slice(1, 2)
}
const hoursIn = (lang: 'en' | 'it', hours: number) => new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: 2 }).format(hours)

const policyOf = (companyId: CompanyId) => {
  const ccnl = ccnls[companyOf(companyId).entities[0]?.ccnl ?? 'C011']
  return { weeks: String(Math.round(ccnl.holidayHours / ccnl.weeklyHours)), rol: String(ccnl.rolHours), notice: '10', cover: '85', approver: 'head' }
}

/**
 * The leave policy: figures with their unit and who approves, saved together; `inPage`, the page saves it with its
 * other rules (R12): no Save and no note of its own, and on a phone every field under its words.
 */
function LeavePolicyCard({ companyId = 'lumen', inPage = false }: { companyId?: CompanyId; inPage?: boolean }) {
  const lang = useBlockLang()
  const words = said[lang].leave
  const ccnl = ccnls[companyOf(companyId).entities[0]?.ccnl ?? 'C011']
  const [saved, setSaved] = useState(() => policyOf(companyId))
  const [draft, setDraft] = useState(saved)
  const [justSaved, setJustSaved] = useState(false)
  const dirty = (Object.keys(draft) as (keyof typeof draft)[]).some((key) => draft[key] !== saved[key])
  const set = (key: keyof typeof draft) => (value: string) => {
    setDraft({ ...draft, [key]: value })
    setJustSaved(false)
  }
  const rows: SettingRow[] = [
    { id: 'holiday', label: words.holiday, description: words.holidayNote(ccnl.name[lang]), control: { type: 'input', value: draft.weeks, unit: words.weeks, onChange: set('weeks') } },
    { id: 'rol', label: words.rol, description: words.rolNote, control: { type: 'input', value: draft.rol, unit: words.hours, onChange: set('rol') } },
    { id: 'closure', label: words.closure, description: words.closureNote, control: { type: 'fixed', label: '24/12/2026 – 6/1/2027', field: true } },
    { id: 'notice', label: words.notice, description: words.noticeNote, control: { type: 'input', value: draft.notice, unit: words.days, onChange: set('notice') } },
    { id: 'cover', label: words.cover, description: words.coverNote, control: { type: 'input', value: draft.cover, unit: '%', onChange: set('cover') } },
    {
      id: 'approver',
      label: words.approver,
      description: words.approverNote,
      control: { type: 'select', value: draft.approver, options: (['head', 'hr', 'owner'] as const).map((value) => ({ value, label: words.approvers[value] })), onChange: set('approver') },
    },
  ]
  return (
    <SettingsList
      title={words.title}
      description={words.description}
      action={
        <Button size="sm" variant="ghost">
          {words.history}
        </Button>
      }
      rows={rows}
      density="compact"
      apply={inPage ? 'now' : 'save'}
      stack={inPage ? 'phone' : undefined}
      save={
        inPage
          ? undefined
          : {
              label: words.save,
              dirty,
              saved: justSaved,
              onSave: () => {
                setSaved(draft)
                setJustSaved(true)
              },
              onReset: () => setDraft(saved),
            }
      }
      footer={inPage ? undefined : words.footer}
    />
  )
}

/** What the agents do alone every month: switches that hold at once. Paying stays with a person, always. */
function AutomationCard() {
  const lang = useBlockLang()
  const words = said[lang].automation
  const answer = usePeopleAnswer('automation', async (api) => {
    const [company, agents] = await Promise.all([api.getCompany('lumen'), api.listAgents('lumen')])
    return { advisor: company.advisor.name, enabled: new Map(agents.map((agent) => [agent.agent, agent.enabled])) }
  })
  const [on, setOn] = useState<Record<string, boolean>>({})
  const rule = (id: string, label: string, description: string, agent: 'payroll' | 'filings' | 'payments' | 'documents'): SettingRow => {
    const checked = on[id] ?? answer?.enabled.get(agent) ?? false
    return { id, label, description, control: { type: 'switch', checked, confirm: words.confirm(label, !checked), onChange: (next) => setOn({ ...on, [id]: next }) } }
  }
  const rows: SettingRow[] | undefined = answer && [
    rule('close', words.close, words.closeNote, 'payroll'),
    rule('send', words.send, words.sendNote(answer.advisor), 'filings'),
    rule('prepare', words.prepare, words.prepareNote, 'payments'),
    rule('deliver', words.deliver, words.deliverNote, 'documents'),
    { id: 'pay', label: words.pay, description: words.payNote, control: { type: 'fixed', label: words.fixed, icon: 'lock' } },
  ]
  return <SettingsList title={words.title} description={words.description} rows={rows} loadingRows={5} density="compact" />
}

/** How payslips reach people: when, in the app always, by email to whoever left. */
function DeliveryCard() {
  const lang = useBlockLang()
  const words = said[lang].delivery
  const answer = usePeopleAnswer('delivery', async (api) => {
    // The people on this month's payroll: whoever starts next month gets theirs then.
    const people = await api.listPeople({ companyId: 'lumen', kind: 'employee', status: ['active', 'leaving'] })
    return { total: people.total, leaving: people.rows.filter((worker) => worker.status === 'leaving').map((worker) => `${worker.first} ${worker.last}`) }
  })
  const [when, setWhen] = useState('with-pay')
  const [email, setEmail] = useState(true)
  const [reminder, setReminder] = useState(true)
  const rows: SettingRow[] | undefined = answer && [
    {
      id: 'when',
      label: words.when,
      description: words.whenNote,
      control: { type: 'segmented', value: when, options: [{ value: 'with-pay', label: words.withPay }, { value: 'approved', label: words.approved }], onChange: setWhen },
      // Under its words, as wide as the card: the board's half-width card has no room beside them.
      stack: true,
    },
    { id: 'app', label: words.app, description: words.appNote, control: { type: 'fixed', label: words.always } },
    { id: 'email', label: words.email, description: words.emailNote(answer.leaving), control: { type: 'switch', checked: email, confirm: email ? undefined : words.confirm, onChange: setEmail } },
    { id: 'reminder', label: words.reminder, description: words.reminderNote, control: { type: 'switch', checked: reminder, onChange: setReminder } },
  ]
  return <SettingsList title={words.title} description={answer ? words.description(answer.total) : undefined} rows={rows} density="compact" />
}

/** What accrues every month, from the company's agreement: the thirteenth, holidays, ROL, severance pay. */
function AccrualsCard({ companyId = 'lumen' }: { companyId?: CompanyId }) {
  const lang = useBlockLang()
  const words = said[lang].accruals
  const agent = peopleWords[lang].agent.payroll.name
  const answer = usePeopleAnswer(`accruals|${companyId}`, async (api) => {
    const [company, people, inbox] = await Promise.all([api.getCompany(companyId), api.listPeople({ companyId, kind: 'employee' }), api.listInbox({ companyId })])
    const partTime = people.rows.filter((worker) => worker.partTimeFrom).map((worker) => `${worker.first} ${worker.last} ${Math.round(worker.partTime * 100)}%`)
    return { ccnl: ccnls[company.entities[0]?.ccnl ?? 'C011'], partTime, payroll: inbox.find((item) => item.kind === 'payroll') }
  })
  const [thirteenth, setThirteenth] = useState('december')
  const ccnl = answer?.ccnl
  const rows: SettingRow[] | undefined = ccnl && [
    {
      id: 'thirteenth',
      label: words.thirteenth,
      description: words.thirteenthNote,
      control: { type: 'segmented', value: thirteenth, options: [{ value: 'december', label: words.inDecember }, { value: 'monthly', label: words.monthly }], onChange: setThirteenth },
    },
    ccnl.months === 14
      ? { id: 'fourteenth', label: words.fourteenth, description: words.fourteenthJuly, control: { type: 'fixed', label: words.july } }
      : { id: 'fourteenth', label: words.fourteenth, description: words.fourteenthNone(ccnl.id), control: { type: 'fixed', label: words.none } },
    { id: 'holiday', label: words.holiday, description: words.holidayNote(ccnl.holidayHours), control: { type: 'fixed', label: hoursIn(lang, ccnl.holidayHours / 12), unit: words.perMonthUnit } },
    { id: 'rol', label: words.rol, description: words.holidayNote(ccnl.rolHours), control: { type: 'fixed', label: hoursIn(lang, ccnl.rolHours / 12), unit: words.perMonthUnit } },
    { id: 'tfr', label: words.tfr, description: words.tfrNote, control: { type: 'link', label: words.funds, onClick: () => undefined } },
    { id: 'part-time', label: words.partTime, description: words.partTimeNote(answer.partTime), control: { type: 'fixed', label: words.automatic, tone: 'violet' } },
  ]
  return (
    <SettingsList
      title={words.title}
      description={ccnl ? words.description(ccnl.name[lang], ccnl.id) : undefined}
      rows={rows}
      loadingRows={6}
      density="compact"
      attribution={answer?.payroll ? { agent, initials: markOf(agent), confidence: answer.payroll.confidence, verified: answer.payroll.verification === 'agrees', at: 'footer' } : undefined}
    />
  )
}

export { AccrualsCard, AutomationCard, DeliveryCard, LeavePolicyCard }
