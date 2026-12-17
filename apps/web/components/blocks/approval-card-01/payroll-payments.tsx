'use client'

// The payroll close's step 6 on the approval card (artboard B6): November's salaries as one transfer, once the advisor
// approved the payroll (payroll-payments-01 with finance-payment-run-01), and the F24 with its sending and debit
// (finance-f24-01 with finance-f24-delegation-01). The run, the F24, the company, its bank and its owner come from the
// API; paying and scheduling ask an agent's person in the kit's confirmation dialog (B6b). On a phone the salaries'
// Pay docks at the foot of the screen and the F24 says its total in the head, without the table.
import { useState } from 'react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@eve-super-agent/ui/components/alert'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Skeleton } from '@eve-super-agent/ui/components/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@eve-super-agent/ui/components/table'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import { addDays, owners } from '../_shared/people-data'
import { peopleWords } from '../_shared/people-words'
import { ApprovalCard } from './approval-card'
import { payrollSaid } from './payroll-words'

const localeOf = (lang: BlockLang) => (lang === 'it' ? 'it-IT' : 'en-GB')
const euros = (lang: BlockLang, amount: number, digits = 2) => new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount)
const at = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`)
/** "gio 10/12", "Thu 10/12". */
const shortDay = (lang: BlockLang, iso: string) => {
  const weekday = new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', timeZone: 'UTC' }).format(at(iso)).replace('.', '')
  return `${weekday} ${new Intl.DateTimeFormat(localeOf(lang), { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(at(iso))}`
}
/** "martedì 15/12", "Tuesday 15/12". */
const longDay = (lang: BlockLang, iso: string) => `${new Intl.DateTimeFormat(localeOf(lang), { weekday: 'long', timeZone: 'UTC' }).format(at(iso))} ${new Intl.DateTimeFormat(localeOf(lang), { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(at(iso))}`
const fullDay = (lang: BlockLang, iso: string) => new Intl.DateTimeFormat(localeOf(lang), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(at(iso))
const monthName = (lang: BlockLang, month: string) => new Intl.DateTimeFormat(localeOf(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
/** An IBAN in groups of four, as a bank writes it. */
const grouped = (iban: string) => iban.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim()
const lastFour = (iban: string) => iban.replace(/\s/g, '').slice(-4)
const markOf = (name: string) => {
  const trade = name.split(' ').find((word) => !/^agent[ei]?$/i.test(word)) ?? name
  return trade.slice(0, 1).toUpperCase() + trade.slice(1, 2)
}

type PaymentsState = 'loading' | 'error'

/**
 * November's salaries, one transfer for everybody, after the advisor's approval (`approval`: who and when, as the
 * board's moment has it). `error` is the bank refusing the single transfer above the account's daily limit (B6-error).
 */
function PayrollSalaries({ approval, state, onChangeBank }: { approval: { name: string; initials: string; at: string }; state?: PaymentsState; onChangeBank?: () => void }) {
  const lang = useBlockLang()
  const words = payrollSaid[lang].salaries
  const { api } = usePeople()
  const answer = usePeopleAnswer('payroll-salaries', async (people) => {
    const [run, company, facts] = await Promise.all([people.getPayrollRun({ companyId: 'lumen', month: '2026-11' }), people.getCompany('lumen'), people.getFinanceFacts('lumen')])
    const owner = (await people.getPerson(company.ownerId)) ?? owners.find((one) => one.id === company.ownerId)
    return { run, company, facts, owner: owner ? `${owner.first} ${owner.last}` : '' }
  })
  const [paid, setPaid] = useState(false)
  const loading = state === 'loading' || !answer
  const run = answer?.run
  const bank = answer ? `${answer.company.bank.name} ···${lastFour(answer.company.bank.iban)}` : ''
  const people = run?.payslips ?? 0
  const approvedAt = new Date(approval.at)
  const time = new Intl.DateTimeFormat('it-IT', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Rome' }).format(approvedAt)
  const day = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Rome' }).format(approvedAt)
  const payments = peopleWords[lang].agent.payments.name
  const payroll = peopleWords[lang].agent.payroll.name
  const limit = answer?.facts?.bankDailyLimit ?? 0
  const done = paid || run?.status === 'paid'
  return (
    <ApprovalCard
      title={words.title}
      description={words.description(people || 42)}
      attribution={{ agent: payments, initials: markOf(payments), confidence: 0.97, verified: true }}
      loading={loading}
      faithful
      figureSize="xs"
      detailsSize="sm"
      confirmIn="dialog"
      step={{ title: words.single, status: done ? { label: words.paid, tone: 'success' } : { label: words.ready } }}
      figures={[
        { label: words.figures.net, value: run ? euros(lang, run.net) : '' },
        { label: words.figures.people, value: String(people) },
        { label: words.figures.date, value: run ? shortDay(lang, run.payDate) : '' },
      ]}
      details={[
        {
          label: words.from,
          value: answer && (
            <>
              {answer.company.bank.name} · <span className="font-mono">{grouped(answer.company.bank.iban)}</span>
            </>
          ),
        },
        { label: words.reason, value: answer ? words.reasonText(monthName(lang, '2026-11'), answer.company.legalName) : '' },
        { label: words.ibansLabel, value: words.ibans(people) },
      ]}
      primary={{
        label: words.pay,
        confirm: words.payConfirm(run ? euros(lang, run.net) : '', people, bank, run ? fullDay(lang, run.payDate) : ''),
        irreversible: words.irreversible,
        disabled: done,
        onClick: async () => {
          const result = await api.payPayroll({ companyId: 'lumen', month: '2026-11' })
          if (result.ok) setPaid(true)
          else toast.error(words.refused)
        },
      }}
      secondary={[
        { label: words.sepa, name: words.sepaName, onClick: () => toast(words.sepaDone) },
        { label: words.bank, name: words.bankName, look: 'link', end: true, onClick: () => onChangeBank?.() },
      ]}
      credits={{ preparedBy: { agent: payroll, initials: markOf(payroll), confidence: 0.96, verified: true }, decidedBy: { name: approval.name, initials: approval.initials, when: words.approvedWhen(day, time) } }}
      decided={done && run && answer ? words.paidDone(answer.owner, shortDay(lang, run.payDate)) : undefined}
      phone={{
        description: null,
        figures: [
          { label: words.phoneFigures.net, value: run ? euros(lang, run.net) : '' },
          { label: words.phoneFigures.date, value: run ? shortDay(lang, run.payDate) : '' },
        ],
        summary: (
          <>
            <span className="text-muted-foreground">{words.phoneFrom(bank)}</span>
            <span>{words.phonePeople(people)}</span>
          </>
        ),
        attributionAfter: true,
        irreversible: words.irreversibleShort,
        dock: true,
        plainCredits: true,
        decidedWhen: day,
      }}
    >
      {state === 'error' && run && (
        <Alert variant="destructive" appearance="soft-headline" size="sm">
          <Icon name="triangle-alert" />
          <AlertTitle>{words.error.title}</AlertTitle>
          <AlertDescription measure="prose">
            <span className="max-md:hidden">{words.error.text(euros(lang, limit, 0), euros(lang, Math.round(run.net), 0))}</span>
            <span className="md:hidden">{words.error.short(euros(lang, limit, 0), euros(lang, Math.round(run.net), 0))}</span>
          </AlertDescription>
          <AlertAction placement="below">
            <Button
              size="sm"
              data-agent-confirm={words.error.splitConfirm(euros(lang, run.net), shortDay(lang, run.payDate), shortDay(lang, addDays(run.payDate, 1)))}
              onClick={() => toast.success(words.error.splitDone)}
            >
              {words.error.split}
            </Button>
            <Button size="sm" variant="outline" className="max-md:hidden" onClick={() => onChangeBank?.()}>
              {words.error.other}
            </Button>
          </AlertAction>
        </Alert>
      )}
    </ApprovalCard>
  )
}

/** November's F24 line by line, with its sending and debit: the advisor's firm sends it with the owner's delegation. */
function PayrollF24({ state }: { state?: 'loading' }) {
  const lang = useBlockLang()
  const words = payrollSaid[lang].f24
  const answer = usePeopleAnswer('payroll-f24', async (api) => {
    const [f24, company, facts] = await Promise.all([api.getF24({ companyId: 'lumen', month: '2026-11' }), api.getCompany('lumen'), api.getFinanceFacts('lumen')])
    const owner = (await api.getPerson(company.ownerId)) ?? owners.find((one) => one.id === company.ownerId)
    return { f24, company, facts, owner: owner ? `${owner.first} ${owner.last}` : '' }
  })
  const [scheduled, setScheduled] = useState(false)
  const loading = state === 'loading' || !answer
  const f24 = answer?.f24
  const filings = peopleWords[lang].agent.filings.name
  const bank = answer ? `${answer.company.bank.name} ···${lastFour(answer.company.bank.iban)}` : ''
  const send = answer?.facts?.f24SentOn ?? (f24 ? addDays(f24.due, -1) : '')
  return (
    <ApprovalCard
      title={words.title}
      description={answer && f24 ? words.description(shortDay(lang, f24.due), answer.facts?.filerFirm ?? answer.company.advisor.firm, answer.company.name) : undefined}
      attribution={{ agent: filings, initials: markOf(filings), confidence: 0.95, verified: true }}
      attributionBelow
      loading={loading}
      faithful
      band
      confirmIn="dialog"
      step={{ title: words.step, status: { label: scheduled ? words.scheduled : words.toSchedule, tone: scheduled ? 'success' : 'neutral' } }}
      details={[
        {
          label: words.labels.delegation,
          icon: 'file-text',
          value: answer && (
            <>
              {words.delegation.lead} <b className="font-label">{answer.owner}</b> {words.delegation.rest(bank)}
            </>
          ),
        },
        { label: words.labels.sending, icon: 'calendar', value: f24 ? words.sending(longDay(lang, send), longDay(lang, f24.due)) : '' },
        { label: words.labels.receipt, icon: 'receipt', value: words.receipt },
      ]}
      primary={{ label: words.schedule, confirm: words.confirm(f24 ? euros(lang, f24.total) : '', f24 ? longDay(lang, f24.due) : '', bank), disabled: scheduled, onClick: () => setScheduled(true) }}
      secondary={[{ label: words.toAccountant, name: words.toAccountantName, look: 'link', onClick: () => toast(words.sent) }]}
      asksPerson
      credits={{ preparedBy: { agent: filings, initials: markOf(filings), confidence: 0.94, verified: true }, inline: true }}
      decided={scheduled ? words.done(longDay(lang, send)) : undefined}
      phone={{ description: answer && f24 ? words.phoneDescription(shortDay(lang, f24.due), answer.facts?.filerFirm ?? answer.company.advisor.firm) : null, value: f24 ? euros(lang, f24.total) : undefined, children: false, plainCredits: true }}
    >
      <Table appearance="inset" density="snug">
        <TableHeader>
          <TableRow>
            <TableHead>{words.columns.line}</TableHead>
            <TableHead>{words.columns.code}</TableHead>
            <TableHead className="text-end">{words.columns.amount}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(f24?.lines ?? Array.from({ length: 6 }, (_, index) => ({ code: String(index), amount: 0 }))).map((line, index) => (
            <TableRow key={line.code}>
              <TableCell>{loading ? index % 2 ? <Skeleton aria-hidden="true" className="h-2.5 w-40" /> : <Skeleton aria-hidden="true" className="h-2.5 w-26" /> : (words.codes[line.code] ?? line.code)}</TableCell>
              <TableCell>{loading ? <Skeleton aria-hidden="true" className="h-2.5 w-4" /> : <span className="font-mono">{line.code}</span>}</TableCell>
              <TableCell className="text-end">{loading ? <Skeleton aria-hidden="true" className="ms-auto h-2.5 w-14" /> : euros(lang, line.amount)}</TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell>{loading ? <Skeleton aria-hidden="true" className="h-2.5 w-8" /> : <span className="font-label">{words.total}</span>}</TableCell>
            <TableCell />
            <TableCell className="text-end">{loading ? <Skeleton aria-hidden="true" className="ms-auto h-2.5 w-14" /> : <span className="font-label">{f24 ? euros(lang, f24.total) : ''}</span>}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </ApprovalCard>
  )
}

export { PayrollF24, PayrollSalaries }
