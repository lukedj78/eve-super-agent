'use client'

// Four uses of the approval card with People's data (block-patterns.md, approval-card-01): November's salaries
// (payroll-payments-01), the F24 (finance-f24-01), a week of shifts (shifts-publish-01) and a group's payroll in one
// approval (enterprise-approval-chains-01). The runs, the F24, the week, the companies and their people come from the
// API, and approving, paying and publishing go through it; the F24's sending dates and the delegation's day live here.
import { useState } from 'react'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { FieldLegend, FieldSet } from '@eve-super-agent/ui/components/field'
import { Label } from '@eve-super-agent/ui/components/label'
import { RadioGroup, RadioGroupItem } from '@eve-super-agent/ui/components/radio-group'
import { Switch } from '@eve-super-agent/ui/components/switch'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@eve-super-agent/ui/components/table'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import { addDays, owners, type CompanyId } from '../_shared/people-data'
import { eurosIn, peopleWords } from '../_shared/people-words'
import { ApprovalCard } from './approval-card'
import { said } from './uses-words'

const markOf = (name: string) => {
  const trade = name.split(' ').find((word) => !/^agent[ei]?$/i.test(word)) ?? name
  return trade.slice(0, 1).toUpperCase() + trade.slice(1, 2)
}
const localeOf = (lang: BlockLang) => (lang === 'it' ? 'it-IT' : 'en-GB')
const dayOf = (lang: BlockLang, iso: string) => new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
const monthName = (lang: BlockLang, month: string) => new Intl.DateTimeFormat(localeOf(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
const count = (lang: BlockLang, value: number) => new Intl.NumberFormat(localeOf(lang)).format(value)
const ownerName = async (api: ReturnType<typeof usePeople>['api'], companyId: CompanyId) => {
  const id = (await api.getCompany(companyId)).ownerId
  const person = (await api.getPerson(id)) ?? owners.find((one) => one.id === id)
  return person ? `${person.first} ${person.last}` : ''
}

/** Officine Lumen's November salaries: approved by the consultant first, then paid with one transfer. */
function SalariesApproval() {
  const lang = useBlockLang()
  const words = said[lang].salaries
  const { api } = usePeople()
  const euros = eurosIn(lang)
  const agent = peopleWords[lang].agent.payments.name
  const answer = usePeopleAnswer('salaries', async (people) => {
    const [run, company] = await Promise.all([people.getPayrollRun({ companyId: 'lumen', month: '2026-11' }), people.getCompany('lumen')])
    return { run, company }
  })
  const run = answer?.run
  const month = monthName(lang, '2026-11')
  const approved = run?.status === 'approved'
  const paid = run?.status === 'paid'
  const people = run?.payslips ?? 0
  return (
    <ApprovalCard
      title={words.title}
      description={run ? words.description(people) : undefined}
      attribution={{ agent, initials: markOf(agent), confidence: 0.97, verified: true }}
      step={run && { title: words.single, status: paid ? { label: words.paid, tone: 'success' } : approved ? { label: words.approved, tone: 'info' } : { label: words.ready } }}
      loading={!run}
      figures={run && [
        { label: words.figures.net, value: euros(run.net) },
        { label: words.figures.people, value: count(lang, people) },
        { label: words.figures.date, value: dayOf(lang, run.payDate) },
      ]}
      details={answer && [
        { label: words.from, value: `${answer.company.bank.name} · ${answer.company.bank.iban}` },
        { label: words.reason, value: words.reasonText(month, answer.company.legalName) },
        { label: words.ibansLabel, value: words.ibans(people) },
      ]}
      credits={{ preparedBy: { agent: peopleWords[lang].agent.payroll.name, initials: markOf(peopleWords[lang].agent.payroll.name), confidence: 0.96, verified: true }, decidedBy: approved || paid ? { name: answer?.company.advisor.name ?? '', initials: 'EM', when: words.approvedWhen } : undefined }}
      primary={
        approved
          ? { label: words.pay, confirm: words.payConfirm(euros(run.net), people), irreversible: `${words.noCash}. ${words.irreversible}`, onClick: async () => void (await api.payPayroll({ companyId: 'lumen', month: '2026-11' })) }
          : { label: words.approve, confirm: words.approveConfirm(month, people), onClick: async () => void (await api.approvePayroll({ companyId: 'lumen', month: '2026-11' })) }
      }
      secondary={approved ? [{ label: words.download, onClick: () => toast(words.download) }] : undefined}
      decided={paid && run ? words.done(dayOf(lang, run.payDate)) : undefined}
    />
  )
}

/** Officine Lumen's November F24, line by line, sent by the consultant with the owner's delegation. */
function F24Approval() {
  const lang = useBlockLang()
  const words = said[lang].f24
  const euros = eurosIn(lang)
  const agent = peopleWords[lang].agent.filings.name
  const answer = usePeopleAnswer('f24', async (api) => {
    const [f24, company, owner] = await Promise.all([api.getF24({ companyId: 'lumen', month: '2026-11' }), api.getCompany('lumen'), ownerName(api, 'lumen')])
    return { f24, company, owner }
  })
  const [scheduled, setScheduled] = useState(false)
  const f24 = answer?.f24
  const send = f24 ? dayOf(lang, addDays(f24.due, -1)) : ''
  return (
    <ApprovalCard
      title={words.title}
      description={answer && f24 ? words.description(dayOf(lang, f24.due), answer.company.advisor.firm) : undefined}
      attribution={{ agent, initials: markOf(agent), confidence: 0.95, verified: true }}
      step={{ title: words.step, status: { label: scheduled ? words.scheduled : words.ready } }}
      asksPerson
      credits={{ preparedBy: { agent, initials: markOf(agent), confidence: 0.94, verified: true } }}
      loading={!f24}
      details={answer && f24 && [
        { label: words.labels.delegation, value: words.delegation(answer.owner, `${answer.company.bank.name} ···${answer.company.bank.iban.replace(/\s/g, '').slice(-4)}`) },
        { label: words.labels.sending, value: words.sending(send, dayOf(lang, f24.due)) },
        { label: words.labels.receipt, value: words.receipt },
      ]}
      primary={{ label: words.schedule, confirm: words.confirm(f24 ? euros(f24.total) : '', f24 ? dayOf(lang, f24.due) : ''), onClick: () => setScheduled(true) }}
      secondary={[{ label: words.toAccountant, onClick: () => toast(words.toAccountant) }]}
      decided={scheduled ? words.done(send) : undefined}
    >
      {f24 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{words.columns.line}</TableHead>
              <TableHead>{words.columns.code}</TableHead>
              <TableHead className="text-end">{words.columns.amount}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {f24.lines.map((line) => (
              <TableRow key={line.code}>
                <TableCell>{words.codes[line.code] ?? line.code}</TableCell>
                <TableCell>
                  <span className="font-mono">{line.code}</span>
                </TableCell>
                <TableCell className="text-end">
                  <span className="font-mono tabular-nums">{euros(line.amount)}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>{words.total}</TableCell>
              <TableCell className="text-end">
                <span className="font-mono tabular-nums">{euros(f24.total)}</span>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </ApprovalCard>
  )
}

/** Trattoria Sette Archi's week from Monday 30/11: the checks, the on-call workers' calls, and Publish. */
function ShiftsApproval() {
  const lang = useBlockLang()
  const words = said[lang].shifts
  const { api } = usePeople()
  const agent = peopleWords[lang].agent.shifts.name
  const from = '2026-11-30'
  const answer = usePeopleAnswer('shifts', async (people) => {
    const [week, staff, owner] = await Promise.all([people.getShiftWeek({ companyId: 'sette-archi', from }), people.listPeople({ companyId: 'sette-archi', kind: 'employee' }), ownerName(people, 'sette-archi')])
    const onCall = new Set(staff.rows.filter((worker) => worker.contract === 'intermittent').map((worker) => worker.id))
    const names = new Map(staff.rows.map((worker) => [worker.id, `${worker.first} ${worker.last}`]))
    return { week, owner, onCall: week.rows.filter((row) => onCall.has(row.workerId) && row.shifts.some(Boolean)).map((row) => ({ name: names.get(row.workerId) ?? '', shifts: row.shifts })) }
  })
  const [scope, setScope] = useState('week')
  const [notify, setNotify] = useState(true)
  const week = answer?.week
  const working = week?.rows.filter((row) => row.shifts.some(Boolean)) ?? []
  const shifts = working.reduce((total, row) => total + row.shifts.filter(Boolean).length, 0)
  const hours = working.reduce((total, row) => total + row.hours, 0)
  const calls = answer?.onCall.length ?? 0
  const shiftDay = (day: string) => new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
  return (
    <ApprovalCard
      title={words.title}
      description={week ? words.description(dayOf(lang, week.days[0] ?? from), dayOf(lang, week.days[6] ?? from)) : undefined}
      status={{ label: week?.published ? words.published : words.draft, tone: week?.published ? 'success' : 'neutral' }}
      credits={{ preparedBy: { agent, initials: markOf(agent), confidence: 0.91, verified: true } }}
      loading={!week}
      figures={week && [
        { label: words.figures.people, value: count(lang, working.length) },
        { label: words.figures.shifts, value: count(lang, shifts) },
        { label: words.figures.hours, value: count(lang, Math.round(hours)) },
      ]}
      checks={week && [
        { label: words.checks.rest, tone: 'success' },
        { label: words.checks.notice, tone: 'success' },
        { label: words.calls(calls), tone: 'warning' },
      ]}
      primary={{ label: words.publish(calls), confirm: words.confirm(calls, dayOf(lang, from)), irreversible: words.irreversible, onClick: async () => void (await api.publishShifts({ companyId: 'sette-archi', week: from })) }}
      decided={week?.published && answer ? words.done(answer.owner) : undefined}
    >
      {week && answer && (
        <div className="grid gap-5">
          <FieldSet>
            <FieldLegend size="label" id="shifts-scope">{words.scope}</FieldLegend>
            <RadioGroup aria-labelledby="shifts-scope" variant="list" value={scope} onValueChange={(next) => next && setScope(String(next))}>
              {(['week', 'weekend'] as const).map((option) => (
                <Label key={option} variant="row" className="justify-start">
                  <RadioGroupItem value={option} />
                  <span className="flex-1">{words.scopes[option]}</span>
                  <span className="text-caption text-muted-foreground">{words.people(working.length)}</span>
                </Label>
              ))}
            </RadioGroup>
          </FieldSet>
          <section aria-label={words.callsTitle} className="grid gap-2">
            <span className="font-label">{words.callsTitle}</span>
            <p className="m-0 text-caption text-muted-foreground">{words.callsNote}</p>
            <ul className="m-0 grid list-none gap-1.5 p-0 text-sm">
              {answer.onCall.map((call) => (
                <li key={call.name} className="flex items-center justify-between gap-2">
                  <span>
                    {call.name} · {week.days.filter((_, index) => call.shifts[index]).map(shiftDay).join(', ')}
                  </span>
                  <Badge variant="secondary">{words.ready}</Badge>
                </li>
              ))}
            </ul>
          </section>
          <Label variant="choice">
            <Switch checked={notify} onCheckedChange={setNotify} />
            {words.notify}
          </Label>
        </div>
      )}
    </ApprovalCard>
  )
}

/** Gruppo Altea's November payroll: three companies, one approval, after the payroll, verification and super agents. */
function GroupApproval() {
  const lang = useBlockLang()
  const words = said[lang].group
  const { api } = usePeople()
  const euros = (amount: number) => new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(amount)
  const agents = peopleWords[lang].agent
  const answer = usePeopleAnswer('group', async (people) => {
    const company = await people.getCompany('altea')
    const [runs, whole, hr] = await Promise.all([Promise.all(company.entities.map((entity) => people.getPayrollRun({ companyId: 'altea', month: '2026-11', entityId: entity.id }))), people.getPayrollRun({ companyId: 'altea', month: '2026-11' }), people.getPerson('altea-piero-viale')])
    return { company, runs, whole, hr: hr ? `${hr.first} ${hr.last}` : '' }
  })
  const whole = answer?.whole
  const done = { label: words.done, tone: 'success' as const }
  const approved = whole !== undefined && whole.status !== 'prepared'
  const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').slice(0, 2)
  return (
    <ApprovalCard
      title={words.title(answer?.company.name ?? 'Gruppo Altea')}
      description={words.description}
      status={{ label: approved ? words.approved : words.turn, tone: approved ? 'success' : 'warning' }}
      loading={!answer}
      chain={answer && whole && [
        { who: agents.payroll.name, initials: markOf(agents.payroll.name), what: words.chain.payroll(whole.payslips, answer.runs.length), state: done },
        { who: agents.verifier.name, initials: markOf(agents.verifier.name), what: words.chain.verifier, state: done },
        { who: agents.super.name, initials: markOf(agents.super.name), what: words.chain.super, state: done },
        { who: answer.hr, initials: initials(answer.hr), what: words.chain.person, state: approved ? done : { label: words.turn, tone: 'warning' } },
      ]}
      primary={{ label: words.approve, confirm: words.confirm(whole?.payslips ?? 0, whole ? euros(whole.net) : ''), irreversible: words.irreversible, onClick: async () => void (await api.approvePayroll({ companyId: 'altea', month: '2026-11' })) }}
      secondary={[{ label: words.open, onClick: () => undefined }]}
      decided={approved && answer ? words.decided(answer.hr) : undefined}
    >
      {answer && whole && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{words.columns.company}</TableHead>
              <TableHead className="text-end">{words.columns.payslips}</TableHead>
              <TableHead className="text-end">{words.columns.net}</TableHead>
              <TableHead className="text-end">{words.columns.cost}</TableHead>
              <TableHead>{words.columns.check}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {answer.runs.map((run, index) => (
              <TableRow key={run.id}>
                <TableCell>{answer.company.entities[index]?.name.replace(/ S\.r\.l\.$/, '')}</TableCell>
                <TableCell className="text-end">
                  <span className="font-mono tabular-nums">{count(lang, run.payslips)}</span>
                </TableCell>
                <TableCell className="text-end">
                  <span className="font-mono tabular-nums">{euros(run.net)}</span>
                </TableCell>
                <TableCell className="text-end">
                  <span className="font-mono tabular-nums">{euros(run.employerCost)}</span>
                </TableCell>
                <TableCell>
                  <Badge variant="success" size="sm">
                    {words.agrees}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>{words.total}</TableCell>
              <TableCell className="text-end">
                <span className="font-mono tabular-nums">{count(lang, whole.payslips)}</span>
              </TableCell>
              <TableCell className="text-end">
                <span className="font-mono tabular-nums">{euros(whole.net)}</span>
              </TableCell>
              <TableCell className="text-end">
                <span className="font-mono tabular-nums">{euros(whole.employerCost)}</span>
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </ApprovalCard>
  )
}

export { F24Approval, GroupApproval, SalariesApproval, ShiftsApproval }
