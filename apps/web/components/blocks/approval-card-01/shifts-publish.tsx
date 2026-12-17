'use client'

// Use · shifts-publish-01 (artboards G4, G4-loading, G4-error, G4-success, G4a): the week being planned ready to
// publish, its people, shifts and cost, the checks the draft passed, the whole week or the weekend only, and the
// call notices the on-call staff's shifts send to the Ministry of Labour. Publishing sends everyone their shifts and
// the notices: a person decides, and an agent that presses it (an assistant outside the page, through WebMCP) waits
// for them in the app's approval dialog (G4a). Once published the notices come back with their receipts; one turned
// back is resent from here. The draft and the forecast are the plan's (people-shifts.ts).
import { useState } from 'react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@eve-super-agent/ui/components/alert'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Button } from '@eve-super-agent/ui/components/button'
import { FieldLegend, FieldSet } from '@eve-super-agent/ui/components/field'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Label } from '@eve-super-agent/ui/components/label'
import { RadioGroup, RadioGroupItem } from '@eve-super-agent/ui/components/radio-group'
import { Switch } from '@eve-super-agent/ui/components/switch'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import type { CompanyId, ShiftKind } from '../_shared/people-data'
import { hourlyRates, weekCostOf } from '../_shared/shift-coverage'
import { localeOf } from '../_shared/table-columns'
import { useNarrow } from '../_shared/use-narrow'
import { ApprovalCard } from './approval-card'

const words = {
  en: {
    ready: 'Ready to publish',
    readyText: (moved: string | undefined) => (moved ? `The shifts agent’s draft with the move of ${moved} applied` : 'The shifts agent’s draft'),
    draft: 'Draft',
    publishedAt: (time: string) => `Published at ${time}`,
    decided: (name: string) => `Decided by ${name} · prepared by the shifts agent`,
    published: 'Published',
    toFix: (count: number) => `${count} to fix`,
    people: 'People',
    shifts: 'Shifts',
    cost: 'Cost',
    rests: 'Rests, the 48-hour average, minors and pregnant workers: all in order',
    restsShort: 'Rests, 48 hours, minors and pregnant workers in order',
    notice: 'On-call staff told more than 24 hours ahead',
    overtime: (name: string, day: string) => `Half an hour of overtime for ${name}, ${day}`,
    overtimeShort: (first: string) => `30 min of overtime for ${first}`,
    scope: 'What you publish',
    week: 'The whole week, 1–6 December',
    weekShort: 'The whole week',
    weekend: 'The weekend only, 4–6 December',
    weekendShort: 'The weekend only, 4–6',
    people2: (count: number) => `${count} people`,
    calls: 'Call notices',
    callsNote: 'Publishing the on-call staff’s shifts is a call: the notice to the Ministry of Labour (UNI-intermittent) leaves before each shift starts, with its receipt.',
    callsPhone: (count: number) => `${count} call notices for the on-call staff leave for the Ministry of Labour, before the shifts, with their receipt.`,
    ready2: 'Ready',
    sent: 'Sent · receipt',
    rejected: 'Turned back',
    cancel: 'If you cancel a shift already published to an on-call worker, the cancellation notice leaves too. Once the shift has started it can’t be cancelled: it is corrected with an amendment.',
    notify: 'Send the notification in the app now',
    notifyShort: 'Notify in the app now',
    asks: 'If an agent asks, it asks you for permission first',
    publish: (calls: number) => `Publish and send ${calls} notices`,
    publishedButton: 'Published and sent',
    resend: (first: string) => `Resend ${first}’s notice`,
    confirm: (scope: string, people: number, calls: number) =>
      `Publish the shifts of ${scope} for ${people} people of the Dining room and the Kitchen and send ${calls} call notices for the on-call staff to the Ministry of Labour. They get the notification at once; the notices leave before the shifts and are corrected only with an amendment. If you then cancel a shift, the cancellation leaves too; once a shift has started it can’t be cancelled. Do you allow it?`,
    scopeWeek: 'the week of 1–6 December',
    scopeWeekend: 'the weekend of 4–6 December',
    resendConfirm: (name: string) => `Send ${name}’s call notice to the Ministry of Labour again, with the corrected tax code`,
    doneFor: (calls: number) => `Shifts from 1 to 6 December published. ${calls} call notices sent to the Ministry of Labour: the receipts are in the documents.`,
    resent: (first: string) => `${first}’s notice is accepted: the receipt is in the documents`,
    errorTitle: 'A call notice was turned back',
    errorText: (name: string, days: string, others: number) =>
      `${name} · shifts of ${days}: the Ministry of Labour doesn’t recognise the tax code. Until an accepted notice leaves, ${name.split(' ')[0]} can’t start those shifts; the other ${others} arrived with their receipt. Correct the record and resend before 18:00 on Saturday 5.`,
    fix: 'Correct and resend',
    receipt: 'Open the rejection receipt',
    slot: { lunch: 'lunch', dinner: 'dinner', both: 'lunch and dinner' },
    and: ' and ',
    sunday: 'Sunday evening',
  },
  it: {
    ready: 'Pronti da pubblicare',
    readyText: (moved: string | undefined) => (moved ? `Bozza dell’Agente turni con lo spostamento di ${moved} applicato` : 'Bozza dell’Agente turni'),
    draft: 'Bozza',
    publishedAt: (time: string) => `Pubblicati alle ${time}`,
    decided: (name: string) => `Decisi da ${name} · preparati dall’Agente turni`,
    published: 'Pubblicati',
    toFix: (count: number) => `${count} da correggere`,
    people: 'Persone',
    shifts: 'Turni',
    cost: 'Costo',
    rests: 'Riposi, media di 48 ore, minori e gestanti: tutto a posto',
    restsShort: 'Riposi, 48 ore, minori e gestanti a posto',
    notice: 'Intermittenti avvisati con più di 24 ore di anticipo',
    overtime: (name: string, day: string) => `Mezz’ora di straordinario a ${name}, ${day}`,
    overtimeShort: (first: string) => `30 min di straordinario a ${first}`,
    scope: 'Cosa pubblichi',
    week: 'Tutta la settimana, 1–6 dicembre',
    weekShort: 'Tutta la settimana',
    weekend: 'Solo il weekend, 4–6 dicembre',
    weekendShort: 'Solo il weekend, 4–6',
    people2: (count: number) => `${count} persone`,
    calls: 'Comunicazioni di chiamata',
    callsNote: 'Pubblicare i turni degli intermittenti è una chiamata: la comunicazione al Ministero del Lavoro (UNI-intermittente) parte prima dell’inizio di ogni turno, con la ricevuta.',
    callsPhone: (count: number) => `Partono ${count} comunicazioni di chiamata degli intermittenti al Ministero del Lavoro, prima dei turni, con la ricevuta.`,
    ready2: 'Pronta',
    sent: 'Inviata · ricevuta',
    rejected: 'Scartata',
    cancel: 'Se annulli un turno già pubblicato a un intermittente, parte anche la comunicazione di annullamento. A turno iniziato non si annulla più: si corregge con una rettifica.',
    notify: 'Manda subito la notifica sull’app',
    notifyShort: 'Notifica subito sull’app',
    asks: 'Se lo chiede un agente, ti chiede prima il permesso',
    publish: (calls: number) => `Pubblica e invia ${calls} comunicazioni`,
    publishedButton: 'Pubblicati e inviati',
    resend: (first: string) => `Reinvia la comunicazione di ${first}`,
    confirm: (scope: string, people: number, calls: number) =>
      `Pubblica i turni ${scope} per ${people} persone di Sala e Cucina e invia ${calls} comunicazioni di chiamata degli intermittenti al Ministero del Lavoro. Ricevono la notifica subito; le comunicazioni partono prima dei turni e si correggono solo con una rettifica. Se poi annulli un turno, parte anche l’annullamento; a turno iniziato non si annulla più. Lo consenti?`,
    scopeWeek: 'della settimana 1–6 dicembre',
    scopeWeekend: 'del weekend 4–6 dicembre',
    resendConfirm: (name: string) => `Reinvia al Ministero del Lavoro la comunicazione di chiamata di ${name}, con il codice fiscale corretto`,
    doneFor: (calls: number) => `Turni dall’1 al 6 dicembre pubblicati. ${calls} comunicazioni di chiamata inviate al Ministero del Lavoro: le ricevute sono nei documenti.`,
    resent: (first: string) => `La comunicazione di ${first} è accettata: la ricevuta è nei documenti`,
    errorTitle: 'Una comunicazione di chiamata è stata scartata',
    errorText: (name: string, days: string, others: number) =>
      `${name} · turni di ${days}: il Ministero del Lavoro non riconosce il codice fiscale. Finché non parte una comunicazione accettata ${name.split(' ')[0]} non può iniziare quei turni; le altre ${others} sono arrivate con la ricevuta. Correggi l’anagrafica e reinvia prima delle 18:00 di sabato 5.`,
    fix: 'Correggi e reinvia',
    receipt: 'Apri la ricevuta di scarto',
    slot: { lunch: 'pranzo', dinner: 'cena', both: 'pranzo e cena' },
    and: ' e ',
    sunday: 'domenica sera',
  },
} satisfies Record<BlockLang, unknown>

const euros = (lang: BlockLang, value: number) => new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }).format(value)
const day = (lang: BlockLang, iso: string) => `${new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`)).replace('.', '')} ${Number(iso.slice(8))}`
const timeOf = (iso: string) => `${Number(iso.slice(11, 13))}:${iso.slice(14, 16)}`

/** "mar 1, mer 2 cena · gio 3, ven 4 pranzo e cena": an on-call worker's days, grouped by what they work. */
function callDays(lang: BlockLang, days: string[], shifts: (ShiftKind | null)[]) {
  const said = words[lang]
  const groups: Record<'lunch' | 'dinner' | 'both', string[]> = { lunch: [], dinner: [], both: [] }
  shifts.forEach((shift, index) => {
    if (shift === 'lunch' || shift === 'dinner') groups[shift].push(day(lang, days[index]!))
    if (shift === 'split') groups.both.push(day(lang, days[index]!))
  })
  return (['dinner', 'lunch', 'both'] as const)
    .filter((kind) => groups[kind].length)
    .map((kind) => `${groups[kind].join(', ')} ${said.slot[kind]}`)
    .join(' · ')
}

type ShiftsPublishProps = {
  companyId?: CompanyId
  week?: string
  /** The boards' states: on its way, published (the toast and the receipts), one notice turned back. */
  state?: 'loading' | 'success' | 'error'
  /** Opens the documents, where the receipts are kept. */
  onReceipts?: () => void
}

function ShiftsPublish({ companyId = 'sette-archi', week = '2026-12-01', state, onReceipts }: ShiftsPublishProps) {
  const lang = useBlockLang()
  const said = words[lang]
  const { api } = usePeople()
  const narrow = useNarrow()
  const answer = usePeopleAnswer(`shifts-publish|${companyId}|${week}`, async (people) => {
    const [plan, staff] = await Promise.all([people.getShiftPlan({ companyId, week }), people.listPeople({ companyId, kind: 'employee' })])
    if (!plan) return undefined
    const rates = await hourlyRates(people, plan, staff.rows)
    const by = plan.publishedAt?.by.kind === 'person' ? await people.getPerson(plan.publishedAt.by.id) : undefined
    return { plan, staff: staff.rows, cost: weekCostOf(plan, staff.rows, rates), by }
  })
  const [scope, setScope] = useState<'week' | 'weekend'>('week')
  const [notify, setNotify] = useState(true)
  const [resent, setResent] = useState(false)
  if (state === 'loading' || !answer) return <ApprovalCard title={said.ready} loading primary={{ label: said.publish(4), confirm: '', onClick: () => undefined }} />
  const { plan, staff, cost, by } = answer
  const names = new Map(staff.map((one) => [one.id, one]))
  const working = plan.draft.rows.filter((row) => row.shifts.some(Boolean))
  const weekendDays = plan.days.map((date, index) => (date >= '2026-12-04' ? index : -1)).filter((index) => index >= 0)
  const weekendPeople = plan.draft.rows.filter((row) => weekendDays.some((index) => row.shifts[index])).length
  const onCall = plan.draft.rows.filter((row) => names.get(row.workerId)?.contract === 'intermittent' && row.shifts.some(Boolean))
  const shown = scope === 'weekend' ? onCall.filter((row) => weekendDays.some((index) => row.shifts[index])) : onCall
  const shifts = working.reduce((sum, row) => sum + row.shifts.filter(Boolean).length, 0)
  const over = plan.draft.rows.find((row) => row.hours > 40)
  const overWorker = over && names.get(over.workerId)
  const moved = plan.suggestionState === 'applied' ? names.get(plan.suggestion.workerId)?.first : undefined
  // The boards' states stand for the week published at the story's time; publishing for real gives the real one.
  const published = plan.published || state === 'success' || state === 'error'
  const failed = state === 'error' && !resent
  const turnedBack = onCall.at(-1)
  const turnedBackWorker = turnedBack && names.get(turnedBack.workerId)
  const at = plan.publishedAt ? timeOf(plan.publishedAt.at) : '16:20'
  const decider = by ? `${by.first} ${by.last}` : 'Laura Venturi'
  const people = scope === 'weekend' ? weekendPeople : working.length
  const confirm = said.confirm(scope === 'weekend' ? said.scopeWeekend : said.scopeWeek, people, shown.length)
  const publish = async () => {
    const result = await api.publishShifts({ companyId, week })
    if (result.ok) toast.success(said.doneFor(shown.length))
  }
  const statusOf = (workerId: string) => (!published ? { label: said.ready2, variant: 'secondary' as const } : failed && workerId === turnedBack?.workerId ? { label: said.rejected, variant: 'destructive' as const } : { label: said.sent, variant: 'success' as const })
  const lastDays = turnedBack ? plan.days.filter((_, index) => turnedBack.shifts[index] && index >= 5).map((date) => day(lang, date)).join(lang === 'it' ? ' e ' : ' and ') : ''
  // The notice turned back spans the page's columns, over this card and the one beside it, as the board draws it.
  return (
    <>
      {failed && turnedBackWorker && (
        <Alert variant="destructive" appearance="soft-headline" size="sm" role="alert" className="col-span-full">
          <Icon name="circle-alert" />
          <AlertTitle>{said.errorTitle}</AlertTitle>
          <AlertDescription>{said.errorText(`${turnedBackWorker.first} ${turnedBackWorker.last}`, lastDays, onCall.length - 1)}</AlertDescription>
          <AlertAction placement="below">
            <Button size="sm" data-agent-confirm={said.resendConfirm(`${turnedBackWorker.first} ${turnedBackWorker.last}`)} onClick={() => { setResent(true); toast.success(said.resent(turnedBackWorker.first)) }}>
              {said.fix}
            </Button>
            <Button size="sm" variant="outline" onClick={onReceipts}>
              {said.receipt}
            </Button>
          </AlertAction>
        </Alert>
      )}
      <ApprovalCard
        title={published ? said.publishedAt(at) : said.ready}
        description={published ? <span className="max-md:hidden">{said.decided(decider)}</span> : <span className="max-md:hidden">{said.readyText(moved)}</span>}
        status={failed ? { label: said.toFix(1), tone: 'warning' } : published ? { label: said.published, tone: 'success' } : { label: said.draft, tone: 'neutral' }}
        figures={[
          { label: said.people, value: String(working.length) },
          { label: said.shifts, value: String(shifts) },
          { label: said.cost, value: euros(lang, cost.total) },
        ]}
        checks={
          narrow
            ? [{ label: said.restsShort, tone: 'success' }]
            : [
                { label: said.rests, tone: 'success' },
                { label: said.notice, tone: 'success' },
                ...(overWorker ? [{ label: said.overtime(`${overWorker.first} ${overWorker.last}`, said.sunday), tone: 'warning' as const }] : []),
              ]
        }
        checksAt="top"
        figuresAcross
        foot
        footNote={said.asks}
        confirmIn="dialog"
        primary={
          failed && turnedBackWorker
            ? { label: said.resend(turnedBackWorker.first), icon: 'send', confirm: said.resendConfirm(`${turnedBackWorker.first} ${turnedBackWorker.last}`), onClick: () => { setResent(true); toast.success(said.resent(turnedBackWorker.first)) } }
            : published
              ? { label: said.publishedButton, icon: 'send', variant: 'outline', disabled: true, confirm: confirm, onClick: () => undefined }
              : { label: said.publish(shown.length), icon: 'send', confirm, onClick: publish }
        }
      >
        <div className="grid gap-5 max-md:gap-4">
          {narrow && (
            <div className="grid gap-3 text-caption">
              <p className="m-0">{said.callsPhone(shown.length)}</p>
              <p className="m-0 flex items-start gap-2 text-muted-foreground">
                <Icon name="dot" className="size-3.5 flex-none [--icon-size:14px]" />
                {said.cancel}
              </p>
              {overWorker && (
                <p className="m-0 flex items-center gap-2 text-(--warning)">
                  <Icon name="triangle-alert" className="size-3.5 [--icon-size:14px]" />
                  {said.overtimeShort(overWorker.first)}
                </p>
              )}
            </div>
          )}
          <FieldSet>
            <FieldLegend size="label" id="shifts-publish-scope" className={narrow ? 'sr-only' : undefined}>
              {said.scope}
            </FieldLegend>
            <RadioGroup aria-labelledby="shifts-publish-scope" value={scope} onValueChange={(next) => next && setScope(next as 'week' | 'weekend')}>
              {(['week', 'weekend'] as const).map((option) => (
                <Label key={option} variant="card" className="items-center">
                  <RadioGroupItem value={option} />
                  <span className="flex-1">{narrow ? (option === 'week' ? said.weekShort : said.weekendShort) : said[option]}</span>
                  {!narrow && <span className="text-caption text-muted-foreground">{said.people2(option === 'week' ? working.length : weekendPeople)}</span>}
                </Label>
              ))}
            </RadioGroup>
          </FieldSet>
          {!narrow && (
            <section aria-label={said.calls} className="grid gap-2">
              <span className="font-label">{said.calls}</span>
              <p className="m-0 text-caption text-muted-foreground">{said.callsNote}</p>
              <ul className="m-0 grid list-none gap-1.5 p-0 text-caption">
                {shown.map((row) => {
                  const worker = names.get(row.workerId)!
                  const status = statusOf(row.workerId)
                  return (
                    <li key={row.workerId} className="flex items-center justify-between gap-2">
                      <span>
                        {worker.first} {worker.last} · {callDays(lang, plan.days, row.shifts)}
                      </span>
                      <Badge variant={status.variant} shape="square">
                        {status.label}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
              {!published && (
                <Alert appearance="soft" size="sm">
                  <Icon name="info" />
                  <AlertDescription measure="prose">{said.cancel}</AlertDescription>
                </Alert>
              )}
            </section>
          )}
          <Label variant="choice">
            <Switch checked={notify} onCheckedChange={setNotify} />
            {narrow ? said.notifyShort : said.notify}
          </Label>
        </div>
      </ApprovalCard>
    </>
  )
}

export { ShiftsPublish }
