'use client'

// Two decisions of an employment (artboards R2v, R2c, R2d): sending a change of contract for signature, with who
// signs and the filing after it, and closing an employment, asked again in an alert dialog because it can't be undone.
// A person decides both; an agent that presses them waits for the person. People's data gives the people and the
// deadlines, people-employment.ts the change and the exit.
import { toast } from '@eve-super-agent/ui/components/toast'
import { useBlockLang } from '../_shared/block-lang'
import { employmentFormats, initialsOfWorker, nameOf } from '../_shared/employment-format'
import { usePeople, usePeopleAnswer } from '../_shared/people-context'
import { ApprovalCard } from './approval-card'
import { employmentWords } from './uses-words'

const plusDays = (iso: string, days: number) => new Date(Date.parse(`${iso.slice(0, 10)}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10)

/** Sending a change of contract for signature (R2v): the person signs first, then the owner; then the consultant files it. */
function ChangeSignature({ workerId }: { workerId: string }) {
  const lang = useBlockLang()
  const words = employmentWords[lang].sign
  const f = employmentFormats(lang)
  const { api } = usePeople()
  const answer = usePeopleAnswer(`change-signature|${workerId}`, async (people) => {
    const [worker, change] = await Promise.all([people.getPerson(workerId), people.getContractChange(workerId)])
    const company = worker ? await people.getCompany(worker.companyId) : undefined
    const owner = company ? await people.getPerson(company.ownerId) : undefined
    return { worker, change, owner, advisor: company?.advisor }
  })
  const worker = answer?.worker
  const change = answer?.change
  const owner = answer?.owner
  const advisor = answer?.advisor?.name ?? ''
  const sent = change?.sent
  const due = change ? f.shortWeekday(plusDays(change.effectiveOn, 5)) : ''
  const send = async () => {
    if (!change) return
    const result = await api.sendContractChange(change.id)
    if (result.ok) toast.success(words.toast(advisor, f.weekday(change.effectiveOn)))
  }
  return (
    <ApprovalCard
      title={words.title}
      description={words.description}
      loading={!answer}
      primary={{ label: words.send, icon: 'send', confirm: words.confirm(nameOf(worker)), onClick: send, disabled: !change }}
      stacked={{
        signers:
          worker && owner
            ? [
                { name: nameOf(worker), initials: initialsOfWorker(worker), detail: sent ? words.signedOn(f.day(sent.at)) : words.first, state: sent ? { label: words.signed, tone: 'success' } : { label: words.notSent } },
                { name: nameOf(owner), initials: initialsOfWorker(owner), detail: sent ? words.ownerSignedOn(owner.role[lang], f.day(sent.at)) : words.second(owner.role[lang], worker.first), state: sent ? { label: words.signed, tone: 'success' } : { label: words.waiting } },
              ]
            : undefined,
        filing: change && {
          title: words.filing,
          detail: sent ? words.filingAfter(advisor, f.weekday(change.effectiveOn), due) : words.filingBefore(due, advisor),
          status: sent ? { label: words.takenOn, tone: 'info' } : { label: words.afterSigning },
        },
        dock: true,
        decider: owner ? { verb: words.decidedBy, name: nameOf(owner), initials: initialsOfWorker(owner) } : undefined,
        done: sent ? { title: words.done, description: words.doneDetail, actions: [{ label: words.file, icon: 'download', onClick: () => toast.success(words.downloaded) }] } : undefined,
      }}
    />
  )
}

/** Closing an employment (R2c), asked again in an alert dialog (R2d): from the last day it is closed for good. */
function ExitConfirm({ workerId, onDevices, onPerson }: { workerId: string; onDevices?: () => void; onPerson?: () => void }) {
  const lang = useBlockLang()
  const words = employmentWords[lang].exit
  const f = employmentFormats(lang)
  const { api } = usePeople()
  const answer = usePeopleAnswer(`exit-confirm|${workerId}`, async (people) => {
    const [worker, exit] = await Promise.all([people.getPerson(workerId), people.getExit(workerId)])
    const [company, deadlines, decider] = await Promise.all([
      worker ? people.getCompany(worker.companyId) : undefined,
      worker ? people.listDeadlines({ companyId: worker.companyId }) : [],
      exit ? people.getPerson(exit.deciderId) : undefined,
    ])
    return { worker, exit, decider, advisor: company?.advisor, unilav: deadlines.find((one) => one.kind === 'unilav-termination' && one.workerIds.includes(workerId)) }
  })
  const worker = answer?.worker
  const exit = answer?.exit
  const decider = answer?.decider
  const name = nameOf(worker)
  const first = worker?.first ?? ''
  const last = f.day(worker?.endsOn ?? '')
  const due = answer?.unilav ? f.shortWeekday(answer.unilav.due) : ''
  const advisor = answer?.advisor?.name ?? ''
  const close = async () => {
    const result = await api.closeEmployment(workerId)
    if (result.ok) toast.success(words.toast(last, due))
  }
  const closed = exit?.closed
  return (
    <ApprovalCard
      title={closed ? words.closedTitle : words.title}
      description={closed && decider ? words.closedDescription(nameOf(decider), f.day(closed.at)) : words.description}
      loading={!answer}
      primary={{ label: words.close, icon: 'log-out', confirm: words.confirm(name, last), onClick: close, disabled: !exit }}
      stacked={{
        note: words.note(last, first),
        tone: 'destructive',
        dock: true,
        dialog: {
          title: words.dialogTitle(name),
          description: words.dialogText(last, exit?.accountsCloseAt ?? '', first),
          aside: decider ? words.dialogAside(nameOf(decider), advisor, due) : undefined,
          confirm: words.dialogConfirm,
          cancel: words.notNow,
        },
        others: [{ label: words.draft, onClick: () => toast.success(words.drafted) }],
        decider: !closed && decider ? { verb: words.decides, name: nameOf(decider), initials: initialsOfWorker(decider), role: words.hr } : undefined,
        done: closed
          ? {
              title: words.done,
              description: words.doneDetail(last, due, advisor),
              actions: [
                ...(onDevices ? [{ label: words.devices, icon: 'laptop' as const, onClick: onDevices }] : []),
                ...(onPerson ? [{ label: words.back(first), variant: 'ghost' as const, onClick: onPerson }] : []),
              ],
            }
          : undefined,
      }}
    />
  )
}

export { ChangeSignature, ExitConfirm }
