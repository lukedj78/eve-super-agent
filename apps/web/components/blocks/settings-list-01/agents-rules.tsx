'use client'

// Three uses of the settings list for the Super agent's rules (artboard A6, agents-rules): the amounts above which a
// person decides, when it proposes to automate an approval, and the rule that starts the payroll close by itself.
// The values are the page's: it holds them until the person saves; the agents don't see this page.
import { Badge } from '@eve-super-agent/ui/components/badge'
import { InputGroup } from '@eve-super-agent/ui/components/input'
import { InputGroupInput } from '@eve-super-agent/ui/components/input-group'
import { Switch } from '@eve-super-agent/ui/components/switch'
import { useBlockLang } from '../_shared/block-lang'
import { SettingsList, type SettingRow } from './settings-list'

const copy = {
  en: {
    thresholds: { title: 'Amount thresholds', description: 'Above these figures a person always decides' },
    expense: 'An expense above',
    expenseHint: 'Today in the inbox: Marco Riva’s expense report',
    incentive: 'An incentive above',
    incentiveHint: 'Estimated benefit over 12 months',
    overtime: 'Overtime above',
    overtimeUnit: 'hours a month',
    confidence: 'An agent less sure than',
    confidenceHint: 'Below it, the job goes to a person',
    propose: { title: 'When to propose automating', row: 'Propose automating an approval', after: 'After', afterName: 'Equal approvals before the proposal', unit: 'equal approvals', text: 'the Super agent proposes to let it do them. Never for decisions that always go to a person.' },
    start: { title: 'Rules that start a job', description: 'The Super agent starts on its own', on: 'ON', onName: 'The rule is on', row: 'Start the payroll close 5 working days before month end', detail: (day: string, who: string, on: string) => `For November: ${day}. The payroll is approved by you. Set by ${who}, HR · ${on}`, name: 'Start the payroll close by itself' },
  },
  it: {
    thresholds: { title: 'Soglie di importo', description: 'Sopra queste cifre decide sempre una persona' },
    expense: 'Una spesa sopra',
    expenseHint: 'Oggi in casella: la nota spese di Marco Riva',
    incentive: 'Un’agevolazione sopra',
    incentiveHint: 'Beneficio stimato sui 12 mesi',
    overtime: 'Uno straordinario sopra',
    overtimeUnit: 'ore al mese',
    confidence: 'Un agente sicuro meno del',
    confidenceHint: 'Sotto, il lavoro passa a una persona',
    propose: { title: 'Quando proporre di automatizzare', row: 'Proponi di automatizzare un’approvazione', after: 'Dopo', afterName: 'Approvazioni uguali prima della proposta', unit: 'approvazioni uguali', text: 'il Super agente ti propone di lasciarle fare a lui. Mai per le decisioni che passano sempre a una persona.' },
    start: { title: 'Regole che avviano un lavoro', description: 'Il Super agente parte da solo', on: 'ON', onName: 'La regola è attiva', row: 'Avvia la chiusura paghe 5 giorni lavorativi prima della fine del mese', detail: (day: string, who: string, on: string) => `Per novembre: ${day}. Le paghe le approvi tu. Impostata da ${who}, HR · ${on}`, name: 'Avvia la chiusura paghe da sola' },
  },
}

type Values = { expense: string; incentive: string; overtime: string; confidence: string; proposeOn: boolean; proposeAfter: string; closeOn: boolean; firstCase: boolean }

function AmountThresholds({ values, onChange, state }: { values: Values; onChange: (patch: Partial<Values>) => void; state?: 'loading' }) {
  const lang = useBlockLang()
  const words = copy[lang]
  const rows: SettingRow[] = [
    { id: 'expense', label: words.expense, description: words.expenseHint, control: { type: 'input', value: values.expense, unit: '€', inputMode: 'numeric', onChange: (value) => onChange({ expense: value }) } },
    { id: 'incentive', label: words.incentive, description: words.incentiveHint, control: { type: 'input', value: values.incentive, unit: '€', inputMode: 'numeric', onChange: (value) => onChange({ incentive: value }) } },
    { id: 'overtime', label: words.overtime, control: { type: 'input', value: values.overtime, unit: words.overtimeUnit, inputMode: 'numeric', onChange: (value) => onChange({ overtime: value }) } },
    { id: 'confidence', label: words.confidence, description: words.confidenceHint, control: { type: 'input', value: values.confidence, unit: '%', inputMode: 'numeric', onChange: (value) => onChange({ confidence: value }) } },
  ]
  return <SettingsList title={words.thresholds.title} description={words.thresholds.description} rows={state === 'loading' ? undefined : rows} layout="fields" />
}

function AutomationRule({ values, onChange }: { values: Values; onChange: (patch: Partial<Values>) => void }) {
  const lang = useBlockLang()
  const words = copy[lang].propose
  // One sentence, as the board writes it: the switch, then "After [3] equal approvals, the Super agent proposes…".
  return (
    <SettingsList
      title={words.title}
      sentence={
        <>
          <Switch aria-label={words.row} checked={values.proposeOn} onCheckedChange={(checked) => onChange({ proposeOn: checked })} />
          <span>{words.after}</span>
          <InputGroup className="w-15">
            <InputGroupInput aria-label={words.afterName} inputMode="numeric" value={values.proposeAfter} onValueChange={(value) => onChange({ proposeAfter: value })} />
          </InputGroup>
          <span className="min-w-0 flex-[1_1_20rem]">
            {words.unit}, {words.text}
          </span>
        </>
      }
    />
  )
}

function AutostartRule({ values, onChange, day, who, on, state }: { values: Values; onChange: (patch: Partial<Values>) => void; day: string; who: string; on: string; state?: 'loading' }) {
  const lang = useBlockLang()
  const words = copy[lang].start
  const rows: SettingRow[] = [{ id: 'close', label: words.row, description: words.detail(day, who, on), name: words.name, control: { type: 'switch', checked: values.closeOn, onChange: (checked) => onChange({ closeOn: checked }) } }]
  return (
    <SettingsList
      title={words.title}
      description={words.description}
      action={
        values.closeOn ? (
          <Badge variant="success" aria-label={words.onName}>
            {words.on}
          </Badge>
        ) : undefined
      }
      rows={state === 'loading' ? undefined : rows}
      loadingRows={1}
      density="compact"
    />
  )
}

export { AmountThresholds, AutomationRule, AutostartRule }
export type { Values as AgentRulesValues }
