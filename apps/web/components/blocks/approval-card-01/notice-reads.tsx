'use client'

// Use · documents-board-reads-01 (artboard R18b): who has read a notice, beside the board. How many confirmed and by
// when, each department's reads, and who hasn't read it yet with why (a last day, an absence); the documents agent's
// reminders, the export of the reads and a reminder sent now, which a person confirms. The notice, the people, their
// departments and absences come from the API and the dataset.
import { Fragment } from 'react'
import { AgentAttribution, AgentAttributionAuthor, AgentAttributionConfidence, AgentAttributionVerified } from '@eve-super-agent/ui/components/agent-attribution'
import { Avatar, AvatarFallback } from '@eve-super-agent/ui/components/avatar'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@eve-super-agent/ui/components/item'
import { Meter, MeterIndicator, MeterTrack } from '@eve-super-agent/ui/components/meter'
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang, type BlockLang } from '../_shared/block-lang'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import { absenceSpans, today, type CompanyId } from '../_shared/people-data'
import type { BoardNotice } from '../_shared/people-documents'
import { peopleWords } from '../_shared/people-words'
import { ApprovalCard } from './approval-card'
import { readsWords } from './reads-words'

/** "ven 27/11", "Fri 27/11"; with the time, "ven 27/11 alle 8:30". */
function dayOf(lang: BlockLang, iso: string, time = false) {
  const at = new Date(iso.length === 10 ? `${iso}T12:00:00+01:00` : iso)
  const weekday = new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { weekday: 'short', timeZone: 'Europe/Rome' }).format(at)
  const parts = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Rome' }).formatToParts(at)
  const day = `${Number(parts.find((part) => part.type === 'day')?.value)}/${Number(parts.find((part) => part.type === 'month')?.value)}`
  const hour = new Intl.DateTimeFormat('it-IT', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Rome' }).format(at)
  return time ? `${weekday} ${day} ${lang === 'it' ? 'alle' : 'at'} ${hour}` : `${weekday} ${day}`
}
const initialsOf = (first: string, last: string) => `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase()

function NoticeReads({ companyId = 'lumen', noticeId = 'notice-lumen-agents' }: { companyId?: CompanyId; noticeId?: string }) {
  const lang = useBlockLang()
  const said = readsWords[lang]
  const agent = peopleWords[lang].agent.documents.name
  const { api } = usePeople()
  const answer = usePeopleAnswer(`notice-reads|${companyId}`, async (people) => {
    const [board, staff, company] = await Promise.all([people.listNotices(companyId), people.listPeople({ companyId, kind: 'employee', limit: 1000 }), people.getCompany(companyId)])
    return { notices: board.notices, people: staff.rows.filter((one) => one.status !== 'starting'), departments: company.departments }
  })
  const notice: BoardNotice | undefined = answer?.notices.find((one) => one.id === noticeId)
  if (!answer || !notice)
    return <ApprovalCard title={said.choose} loading primary={{ label: said.remind, confirm: said.remind, onClick: () => undefined }} foot />
  const reached = answer.people.filter((one) => (notice.audience.kind === 'everyone' ? true : notice.audience.kind === 'department' ? one.departmentId === notice.audience.departmentId : notice.audience.workerIds.includes(one.id)))
  const unread = (notice.unread ?? []).map((entry) => ({ ...entry, person: answer.people.find((one) => one.id === entry.workerId) })).filter((entry) => entry.person)
  const departmentName = (id: string) => answer.departments.find((one) => one.id === id)?.name[lang] ?? id
  const whom =
    notice.audience.kind === 'everyone'
      ? said.everyone(reached.length)
      : notice.audience.kind === 'people'
        ? said.called(reached.length)
        : said.department(departmentName(notice.audience.departmentId), reached.length)
  const byDepartment = answer.departments
    .map((department) => {
      const there = reached.filter((one) => one.departmentId === department.id)
      return { department, of: there.length, read: there.length - unread.filter((entry) => entry.person?.departmentId === department.id).length }
    })
    .filter((row) => row.of > 0)
  const why = (entry: (typeof unread)[number]) => {
    const person = entry.person
    if (!person) return ''
    const name = departmentName(person.departmentId)
    if (person.endsOn) return said.lastDay(name, dayOf(lang, person.endsOn))
    const away = absenceSpans.find((span) => span.workerId === person.id && span.from <= today && span.to >= today)
    return away ? said.absent(name, dayOf(lang, away.from)) : name
  }
  const leaving = unread.find((entry) => entry.person?.endsOn)?.person
  const title = notice.title[lang]
  return (
    <ApprovalCard
      title={title}
      description={
        <>
          <span className="max-md:hidden">{said.audience(whom, said.confirm[notice.confirm])}</span>
          <span className="md:hidden">{said.audience(whom, said.phoneConfirm[notice.confirm])}</span>
        </>
      }
      figures={[
        { label: notice.confirm === 'signature' ? said.signed : said.readIt, value: said.of(reached.length - unread.length, reached.length) },
        ...(notice.due ? [{ label: said.due, value: dayOf(lang, notice.due) }] : []),
      ]}
      primary={{
        label: said.remind,
        icon: 'bell',
        variant: 'outline',
        disabled: unread.length === 0,
        confirm: said.remindConfirm(unread.length, title),
        onClick: async () => {
          const result = await api.remindNotice(notice.id)
          if (result.ok) toast.success(said.reminded(unread.length))
        },
      }}
      secondary={[{ label: said.export, name: said.exportName, icon: 'download', phone: false, onClick: () => toast.success(said.exported) }]}
      foot
    >
      <section aria-label={said.byDepartment} className="grid gap-2">
        <h3 className="m-0 text-caption font-label">{said.byDepartment}</h3>
        {byDepartment.map((row) => (
          <span key={row.department.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_2.5rem] items-center gap-3 text-caption">
            <span>{row.department.name[lang]}</span>
            <Meter value={(row.read / row.of) * 100} aria-label={said.department_(row.department.name[lang])} tone={row.read === row.of ? 'success' : 'default'}>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>
            <span className="text-end tabular-nums text-muted-foreground">
              {row.read}/{row.of}
            </span>
          </span>
        ))}
      </section>
      <section aria-label={unread.length ? said.unread(unread.length) : said.allRead} className="grid gap-1 border-t border-border-muted pt-4">
        <h3 className="m-0 text-caption font-label">{unread.length ? said.unread(unread.length) : said.allRead}</h3>
        <ItemGroup bleed>
          {unread.map((entry, index) => (
            <Fragment key={entry.workerId}>
              {index > 0 && <ItemSeparator />}
              <Item size="sm" className="flex-nowrap">
                <ItemMedia>
                  <Avatar size="default" aria-hidden="true">
                    <AvatarFallback>{initialsOf(entry.person?.first ?? '', entry.person?.last ?? '')}</AvatarFallback>
                  </Avatar>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{`${entry.person?.first} ${entry.person?.last}`}</ItemTitle>
                  <ItemDescription>{why(entry)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={entry.opened ? 'warning' : 'secondary'}>{entry.opened ? said.notSigned : said.notOpened}</Badge>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      </section>
      <div className="grid gap-2 border-t border-border-muted pt-4">
        <AgentAttribution>
          <AgentAttributionAuthor initials={agent.replace(/^Agente\s+/i, '').slice(0, 2).replace(/^./, (letter) => letter.toUpperCase())}>{agent}</AgentAttributionAuthor>
          <AgentAttributionConfidence value={0.98} label={said.confidence(agent)} />
          <AgentAttributionVerified verified>{said.verified}</AgentAttributionVerified>
        </AgentAttribution>
        {notice.reminders && (
          <p className="m-0 text-caption text-muted-foreground">
            {said.reminders(dayOf(lang, notice.reminders.sent, true), dayOf(lang, notice.reminders.next, true))}
            {leaving && said.handedOver(`${leaving.first} ${leaving.last}`)}
          </p>
        )}
      </div>
    </ApprovalCard>
  )
}

export { NoticeReads }
