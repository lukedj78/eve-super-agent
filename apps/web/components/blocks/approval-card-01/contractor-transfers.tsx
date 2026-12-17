'use client'

// Use · contractors-sepa-01 (artboard R3b, «2 · Paga»): the month's transfers to the collaborators, one line per
// matched document, net of withholding and ENASARCO, VAT on top; what was paid already and what waits said under
// them; one SEPA file that a person confirms. The documents, fees and the month come from People's API.
import { Fragment } from 'react'
import { Avatar, AvatarFallback } from '@eve-super-agent/ui/components/avatar'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from '@eve-super-agent/ui/components/item'
import { Separator } from '@eve-super-agent/ui/components/separator'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@eve-super-agent/ui/components/table'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import { useNarrow } from '../_shared/use-narrow'
import { monthSummaryOf, type ContractorDocument } from '../_shared/people-contractors'
import { owners, workerOf, type CompanyId, type PayMonth } from '../_shared/people-data'
import { peopleWords } from '../_shared/people-words'
import { formatsIn } from '../_shared/table-columns'
import { ApprovalCard } from './approval-card'
import { transfersWords } from './uses-words'

const localeOf = (lang: BlockLang) => (lang === 'it' ? 'it-IT' : 'en-GB')
/** "lun 30/11". */
const weekday = (lang: BlockLang, iso: string) => `${new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`))} ${dayMonth(iso)}`
/** "27/11", "16/1/2027": a day as the boards write it, the year only when asked. */
const dayMonth = (iso: string, year = false) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)}/${Number(m)}${year ? `/${y}` : ''}`
}
const at = (lang: BlockLang, iso: string) => {
  const moment = new Date(iso)
  const day = `${new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', timeZone: 'Europe/Rome' }).format(moment)} ${dayMonth(iso)}`
  return `${day}, ${new Intl.DateTimeFormat(localeOf(lang), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }).format(moment)}`
}
const initialsOf = (first: string, last: string) => `${first[0] ?? ''}${last[0] ?? ''}`
/** "IT·· ···· 1190": the account's last four digits, enough to recognise it. */
const maskedIban = (iban: string) => `IT·· ···· ${iban.replace(/\s/g, '').slice(-4)}`
const nameOf = (id: string) => {
  const person = workerOf(id) ?? owners.find((one) => one.id === id)
  return person ? `${person.first} ${person.last}` : ''
}
const markOf = (agent: string) => {
  const trade = agent.split(' ').find((word) => !/^agent[ei]?$/i.test(word)) ?? agent
  return trade.slice(0, 1).toUpperCase() + trade.slice(1, 2)
}

function ContractorTransfers({ companyId, month = '2026-11' }: { companyId?: CompanyId; month?: PayMonth }) {
  const lang = useBlockLang()
  const words = transfersWords[lang]
  const narrow = useNarrow()
  const euros = formatsIn(lang).euros
  const people = usePeople()
  const company = companyId ?? people.company
  const answer = usePeopleAnswer(`contractor-month|${company}|${month}`, (api) => api.getContractorMonth({ companyId: company, month }))
  const summary = answer ? monthSummaryOf(answer) : undefined
  const agent = peopleWords[lang].agent.collaborators.name
  const number = (document: ContractorDocument) => (document.number.startsWith('FPR') ? document.number : `n. ${document.number}`)
  const reasonOf = (line: NonNullable<typeof summary>['transfers'][number]) => {
    const { document } = line
    if (document.source === 'portal') return [words.receipt(number(document)), `${words.net(euros(document.amount - line.withholding))} + ${words.stamp(euros(line.stamp))}`].join(' · ')
    if (document.enasarcoRate) return [words.commissions(number(document)), words.withholding(euros(line.withholding)), words.enasarco(euros(line.enasarco))].join(' · ')
    return [words.invoice(number(document)), line.withholding ? words.withholding(euros(line.withholding)) : words.flat].join(' · ')
  }
  const lines = summary?.transfers.map((line) => ({ line, worker: workerOf(line.document.workerId!)! }))
  const prepared = answer?.transfersPrepared
  const debit = answer ? weekday(lang, answer.payOn) : ''
  const postponed = summary?.toDecide.map((document) => `${nameOf(document.workerId!)} ${number(document)}`).join(lang === 'it' ? ' e ' : ' and ') ?? ''
  const agency = answer?.documents.find((document) => document.agency)
  const earlier = answer?.paidAlready[0]

  const table = lines && (
    <>
      <div className="grid max-md:hidden">
        <Table aria-label={words.title} appearance="card">
          <TableHeader>
            <TableRow>
              <TableHead>{words.payee}</TableHead>
              <TableHead>{words.iban}</TableHead>
              <TableHead>{words.reason}</TableHead>
              <TableHead numeric>{words.amount}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map(({ line, worker }) => (
              <TableRow key={line.document.id}>
                <TableHead scope="row">
                  <span className="flex items-center gap-2.5">
                    <Avatar size="default" aria-hidden="true">
                      <AvatarFallback>{initialsOf(worker.first, worker.last)}</AvatarFallback>
                    </Avatar>
                    {`${worker.first} ${worker.last}`}
                  </span>
                </TableHead>
                <TableCell>
                  <span className="font-mono text-caption whitespace-nowrap">{maskedIban(worker.iban)}</span>
                </TableCell>
                <TableCell>
                  <span className="text-caption">{reasonOf(line)}</span>
                </TableCell>
                <TableCell numeric>
                  <span className="text-foreground">{euros(line.net)}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableHead scope="row" colSpan={3}>
                {words.total(lines.length)}
              </TableHead>
              <TableCell numeric>
                <span className="font-label text-foreground">{euros(summary!.transfersTotal)}</span>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <ItemGroup className="md:hidden" aria-label={words.title}>
        {lines.map(({ line, worker }, index) => (
          <Fragment key={line.document.id}>
            {index > 0 && <ItemSeparator />}
            <Item size="sm">
              <Avatar size="default" aria-hidden="true" className="flex-none">
                <AvatarFallback>{initialsOf(worker.first, worker.last)}</AvatarFallback>
              </Avatar>
              <ItemContent>
                <ItemTitle>{`${worker.first} ${worker.last}`}</ItemTitle>
                <ItemDescription>
                  <span className="font-mono">{maskedIban(worker.iban)}</span>
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <span className="text-sm tabular-nums text-foreground">{euros(line.net)}</span>
              </ItemActions>
            </Item>
          </Fragment>
        ))}
        <ItemSeparator />
        <Item size="sm">
          <ItemContent>
            <ItemTitle>{words.totalShort}</ItemTitle>
          </ItemContent>
          <ItemActions>
            <span className="text-sm font-label tabular-nums text-foreground">{euros(summary!.transfersTotal)}</span>
          </ItemActions>
        </Item>
      </ItemGroup>
      <div className="grid gap-3 text-caption text-muted-foreground">
        {earlier && (
          <p className="m-0 max-md:hidden">
            {words.paidAlready(dayMonth(earlier.on), nameOf(earlier.workerId), earlier.number, euros(earlier.amount), earlier.next.number, weekday(lang, earlier.next.on))}
          </p>
        )}
        <Separator className="max-md:hidden" />
        <p className="m-0 max-md:hidden">{words.postponed(postponed, words.agency(agency?.agency?.name ?? ''), dayMonth(agency?.paidLater?.on ?? ''))}</p>
        <p className="m-0 md:hidden">{words.postponedShort(postponed)}</p>
      </div>
    </>
  )

  return (
    <ApprovalCard
      title={words.title}
      description={answer ? <><span className="max-md:hidden">{words.description(debit)}</span><span className="md:hidden">{words.phoneDescription(summary!.transfers.length, debit)}</span></> : undefined}
      status={answer && (prepared ? { label: words.ready, tone: 'success' } : { label: words.toConfirm, tone: 'warning' })}
      loading={!answer}
      primary={{
        label: summary ? (narrow ? words.prepareShort(euros(summary.transfersTotal)) : words.prepare(summary.transfers.length, euros(summary.transfersTotal))) : '',
        icon: 'landmark',
        confirm: summary ? words.confirm(summary.transfers.length, euros(summary.transfersTotal)) : '',
        beside: narrow ? undefined : words.beside,
        onClick: async () => {
          const result = await people.api.prepareContractorTransfers({ companyId: company, month })
          if (result.ok && summary && answer) {
            const who = nameOf((await people.api.getCompany(company)).ownerId)
            toast.success(words.toast(summary.transfers.length, euros(summary.transfersTotal)), { description: words.toastDetail(who, debit) })
          }
        },
      }}
      decided={prepared && words.decided(prepared.by.kind === 'person' ? nameOf(prepared.by.id) : agent, at(lang, prepared.at))}
      credits={answer && { preparedBy: { agent, initials: markOf(agent), confidence: answer.confidence.transfers, verified: true }, plain: true }}
    >
      {table}
    </ApprovalCard>
  )
}

export { ContractorTransfers }
