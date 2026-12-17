'use client'

// Two uses of the settings list on R12, with People's data: the expense policy the expenses agent checks every claim
// against (expenses-policy-01), and who the company tells what, on which channel (notifications-company-01). The
// owner comes from the API; the policy's own figures and the notices' channels aren't in the dataset and live here.
// The page saves them together: the lists hold their changes until then.
import { useState } from 'react'
import { AgentAttribution, AgentAttributionAuthor, AgentAttributionConfidence, AgentAttributionVerified } from '@eve-super-agent/ui/components/agent-attribution'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang } from '../_shared/block-lang'
import { usePeopleAnswer } from '../_shared/people-context'
import type { CompanyId } from '../_shared/people-data'
import { peopleWords } from '../_shared/people-words'
import { agentInitialsOf } from '../_shared/table-columns'
import { useNarrow } from '../_shared/use-narrow'
import { policiesWords } from './policies-words'
import { SettingsList, type SettingRow } from './settings-list'

const optionsOf = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }))

/** The expense policy: limits with their unit, how trips and cash are treated, and the way to the delegations. */
function ExpensePolicyCard({ companyId = 'lumen', onDelegations }: { companyId?: CompanyId; onDelegations: () => void }) {
  const lang = useBlockLang()
  const words = policiesWords[lang].expenses
  const narrow = useNarrow()
  const owner = usePeopleAnswer(`owner|${companyId}`, async (api) => {
    const company = await api.getCompany(companyId)
    const person = await api.getPerson(company.ownerId)
    return person ? `${person.first} ${person.last}` : ''
  })
  const [values, setValues] = useState({ hotel: '180', meals: '50', mileage: 'aci', trips: 'receipts', cash: 'taxed', italy: lang === 'it' ? '46,48 €' : '€46.48', abroad: lang === 'it' ? '77,47 €' : '€77.47', currency: 'ecb' })
  const [on, setOn] = useState({ traceable: true, receipt: true, advance: false })
  const set = (key: keyof typeof values) => (value: string) => setValues({ ...values, [key]: value })
  const toggle = (key: keyof typeof on) => (checked: boolean) => setOn({ ...on, [key]: checked })
  const policy: SettingRow[] = [
    { id: 'hotel', label: words.hotel, description: words.hotelNote, control: { type: 'input', value: values.hotel, unit: words.perNight, onChange: set('hotel') } },
    { id: 'meals', label: words.meals, description: words.mealsNote, control: { type: 'input', value: values.meals, unit: words.perPerson, onChange: set('meals') } },
    { id: 'mileage', label: words.mileage, description: words.mileageNote, control: { type: 'select', value: values.mileage, options: optionsOf(words.mileageOptions), onChange: set('mileage') } },
    { id: 'trips', label: words.trips, description: words.tripsNote, control: { type: 'select', value: values.trips, options: optionsOf(words.tripsOptions), onChange: set('trips') } },
    { id: 'cash', label: words.cash, description: words.cashNote, control: { type: 'select', value: values.cash, options: optionsOf(words.cashOptions), onChange: set('cash') } },
    { id: 'italy', label: words.dailyItaly, description: words.dailyItalyNote, control: { type: 'input', value: values.italy, unit: words.perDay, inputMode: 'decimal', wide: true, onChange: set('italy') } },
    { id: 'abroad', label: words.dailyAbroad, description: words.dailyAbroadNote, control: { type: 'input', value: values.abroad, unit: words.perDay, inputMode: 'decimal', wide: true, onChange: set('abroad') } },
    { id: 'traceable', label: words.traceable, description: words.traceableNote, control: { type: 'switch', checked: on.traceable, onChange: toggle('traceable') } },
    { id: 'currency', label: words.currency, description: words.currencyNote, control: { type: 'select', value: values.currency, options: optionsOf(words.currencyOptions), onChange: set('currency') } },
    { id: 'approval', label: words.approval, description: words.approvalNote(owner ?? ''), control: { type: 'link', label: words.delegations, onClick: onDelegations } },
    { id: 'receipt', label: words.receipt, description: words.receiptNote, control: { type: 'switch', checked: on.receipt, onChange: toggle('receipt') } },
    { id: 'advance', label: words.advance, control: { type: 'switch', checked: on.advance, onChange: toggle('advance') } },
    // "Hotel", "Meals", "Mileage" are the accounting codes' rows too: each control says it is the policy's.
  ]
  const rows = owner === undefined ? undefined : policy.map((row) => ({ ...row, name: `${row.label} · ${words.title}` }))
  return (
    <SettingsList
      title={words.title}
      description={words.description}
      // The staff's PDF is a computer's: a phone's board leaves it out.
      action={
        narrow ? undefined : (
          <Button size="sm" variant="ghost" aria-label={words.pdfName} onClick={() => toast.success(words.pdfReady)}>
            <Icon name="download" />
            {words.pdf}
          </Button>
        )
      }
      rows={rows}
      loadingRows={12}
      stack="phone"
      density="compact"
    />
  )
}

/** Who the company tells what, on which channel; the quiet hours everyone starts from; what a stuck request does. */
function CompanyNotificationsCard() {
  const lang = useBlockLang()
  const words = policiesWords[lang].notifications
  const agent = peopleWords[lang].agent.setup.name
  const narrow = useNarrow()
  const [quiet, setQuiet] = useState({ from: '19:00', to: '08:00', days: 'weekend' })
  const [reminders, setReminders] = useState('owner')
  const c = words.channels
  const notice = (id: keyof typeof words.rows, tags: string[]): SettingRow => {
    const row = words.rows[id]
    return { id, label: row.label, description: 'note' in row ? row.note : undefined, value: row.who, control: { type: 'tags', labels: tags } }
  }
  const rows: SettingRow[] = [
    notice('inbox', [c.app, c.email]),
    notice('deadlines', [c.email, c.chat]),
    notice('anomalies', [c.app, c.chat]),
    notice('overtime', [c.app, c.chat]),
    notice('payslips', [c.app, c.email]),
    {
      id: 'quiet',
      label: words.quiet,
      description: words.quietNote,
      control: {
        type: 'time-range',
        from: quiet.from,
        to: quiet.to,
        fromLabel: words.from,
        toLabel: words.to,
        onChange: (from, to) => setQuiet({ ...quiet, from, to }),
        days: { label: words.days, value: quiet.days, options: optionsOf(words.dayOptions), onChange: (days) => setQuiet({ ...quiet, days }) },
      },
    },
    { id: 'reminders', label: words.reminders, description: words.remindersNote, control: { type: 'select', value: reminders, options: optionsOf(words.reminderOptions), onChange: setReminders, wide: true } },
  ]
  return (
    <SettingsList
      title={words.title}
      description={words.description}
      // At the head's end on a computer; a phone says it at the foot, as its board does.
      action={
        narrow ? undefined : (
          <AgentAttribution>
            <span className="text-caption text-muted-foreground">{words.preparedBy}</span>
            <AgentAttributionAuthor initials={agentInitialsOf(agent)}>{agent}</AgentAttributionAuthor>
            <AgentAttributionConfidence value={0.93} label={words.confidence(agent)} />
            <AgentAttributionVerified verified>{words.verified}</AgentAttributionVerified>
          </AgentAttribution>
        )
      }
      attribution={narrow ? { agent, initials: agentInitialsOf(agent), confidence: 0.93, verified: true, at: 'footer' } : undefined}
      columns={{ label: words.notice, value: words.who, control: words.channel }}
      rows={rows}
      stack="phone"
      density="compact"
    />
  )
}

export { CompanyNotificationsCard, ExpensePolicyCard }
