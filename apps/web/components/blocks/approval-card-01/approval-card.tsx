'use client'

import { Fragment, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AgentConfirmInline, type ConfirmLabels } from '@/components/agent/confirm'
import { currentQuestion, subscribe } from '@/components/agent/confirm-store'
import {
  AgentAttribution,
  AgentAttributionAuthor,
  AgentAttributionConfidence,
  AgentAttributionVerified,
} from '@eve-super-agent/ui/components/agent-attribution'
import { Alert, AlertDescription, AlertTitle } from '@eve-super-agent/ui/components/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@eve-super-agent/ui/components/alert-dialog'
import { Avatar, AvatarFallback } from '@eve-super-agent/ui/components/avatar'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Button } from '@eve-super-agent/ui/components/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Icon, type IconName } from '@eve-super-agent/ui/components/icon'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@eve-super-agent/ui/components/item'
import { Skeleton } from '@eve-super-agent/ui/components/skeleton'
import { Spinner } from '@eve-super-agent/ui/components/spinner'
import { Stat, StatLabel, StatValue } from '@eve-super-agent/ui/components/stat'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { useBlockLang } from '../_shared/block-lang'

type Tone = 'success' | 'neutral' | 'info' | 'warning' | 'danger'
type ApprovalAttribution = { agent: string; initials: string; confidence?: number; verified?: boolean }

type ApprovalCardProps = {
  title: string
  description?: ReactNode
  /** Where the batch stands: "Ready · to approve", "Draft", "Your turn". */
  status?: { label: string; tone?: Tone }
  /** The agent that prepared it. */
  attribution?: ApprovalAttribution
  /** Three or four figures across the top: total, how many, when. Undefined while they load. */
  figures?: { label: string; value: ReactNode }[]
  /** Who did what before it reached the person: agents, then the person whose turn it is. */
  chain?: { who: string; initials: string; what: string; state: { label: string; tone?: Tone } }[]
  /** The summary itself, made of the kit's Table or a list: the block places it. */
  children?: ReactNode
  /** Label and value: from which account, with which reason. */
  details?: { label: string; value: ReactNode; /** With an icon on every detail they read as a list of facts, each after its icon, the names said to a screen reader only (B6's F24). */ icon?: IconName }[]
  /** What was checked, each with its outcome. */
  checks?: { label: string; tone: 'success' | 'warning' | 'danger' }[]
  /** `top`: the checks right under the figures, in the caption size, before the summary (G4). */
  checksAt?: 'top'
  /** The figures three across on every screen, a phone's tiles smaller (G4's people, shifts and cost). */
  figuresAcross?: boolean
  /**
   * The one action that commits the batch. An agent that presses it waits for the person, who answers inside the
   * card (`confirm` is the question). `irreversible` says what can't be undone, before it's pressed.
   */
  primary: { label: string; confirm: string; onClick: () => void | Promise<void>; irreversible?: ReactNode; disabled?: boolean; icon?: IconName; beside?: ReactNode; /** `outline` when the step is a reminder, not the batch's commit. */ variant?: 'default' | 'outline' }
  secondary?: { label: string; onClick: () => void; icon?: IconName; /** Its whole name for an agent, when the label alone could be another card's. */ name?: string; /** `false`: a phone leaves it to the computer. */ phone?: false; /** `link`: an underlined link instead of a button; `end` puts it at the row's end (Change bank, B6). */ look?: 'link'; end?: boolean }[]
  /** The actions at the card's foot, at its end, the others before the main one (a report: Export, Send a reminder). */
  foot?: boolean
  /** With `foot`: a line at the foot's start, on a computer ("An agent that asks has to ask you first"). */
  footNote?: ReactNode
  /**
   * Where an agent's question waits for the person: inside the card (the default), or in the app's approval dialog
   * (`dialog`, the kit's confirmation dialog), as a board draws an assistant outside the page asking (B5a, B6b, G4a).
   */
  confirmIn?: 'card' | 'dialog'
  /** Once decided: who did it and when. It replaces the actions. */
  decided?: ReactNode
  /** A heading over the details and the action, with its own state: "Single transfer · Ready to approve". */
  step?: { title: string; status?: { label: string; tone?: Tone } }
  /** Under the action: it asks a person to confirm, said with its icon. */
  asksPerson?: boolean
  /** At the foot: the other agent that prepared part of it, and the person who decided the step before. */
  credits?: { preparedBy?: ApprovalAttribution; decidedBy?: { name: string; initials: string; when: string }; plain?: boolean; /** Under the action in the card's body, with no rule before it (B6's F24). */ inline?: boolean }
  loading?: boolean
  /**
   * The decision as boards R2v and R2c draw it, instead of the figures, chain and row of buttons: who signs in rows, a
   * filing in its own box, a note, the one action across the card (red when it ends something) and the others under
   * it, the person who decides; on a phone the action docks at the foot of the screen. With `dialog` the action asks
   * first in an alert dialog (centred on a phone too), whose own button commits. `done` takes the note's and the
   * actions' place once decided.
   */
  stacked?: StackedDecision
  /** The agent that prepared it on its own line under the description, instead of at the head's end (a narrow card, B6's F24). */
  attributionBelow?: boolean
  /** `xs`: the figures as small tiles, their value at the subheading size (B6). */
  figureSize?: 'xs'
  /** `sm`: the details in the caption size, their names in a 140px column (B6's transfer). */
  detailsSize?: 'sm'
  /** The step, its details and the action in a part of their own, under a hairline across the card (B6's F24). */
  band?: boolean
  /**
   * While `loading`, the card keeps its own layout, part by part, with skeletons where the words and figures go (the
   * loading boards, B6): the figures, details, actions and credits it is given, their values not read yet.
   */
  faithful?: boolean
  /** How the card reads on a phone, where the board draws it shorter (B6). */
  phone?: ApprovalPhone
}

type ApprovalPhone = {
  /** Another line under the title, or `null` for none. */
  description?: ReactNode | null
  /** A figure at the head's end (the F24's total). */
  value?: string
  /** Other figures, fewer and shorter. */
  figures?: { label: string; value: ReactNode }[]
  /** `false`: the summary the use gives (a table) stays on a computer. */
  children?: false
  /** A few lines in place of the step and its details. */
  summary?: ReactNode
  /** The agent that prepared it under the summary, instead of in the head. */
  attributionAfter?: boolean
  /** A shorter note on what can't be undone. */
  irreversible?: ReactNode
  /** The action docks at the foot of the screen, the whole width; the secondary ones stay on a computer. */
  dock?: boolean
  /** The credits without "Prepared by", and the decision's shorter day. */
  plainCredits?: boolean
  decidedWhen?: string
}

type StackedDecision = {
  signers?: { name: string; initials: string; detail: string; state: { label: string; tone?: Tone } }[]
  filing?: { title: string; detail: ReactNode; status?: { label: string; tone?: Tone } }
  note?: ReactNode
  tone?: 'default' | 'destructive'
  dock?: boolean
  dialog?: { title: string; description: ReactNode; aside?: ReactNode; confirm: string; cancel: string }
  others?: { label: string; onClick: () => void }[]
  decider?: { verb: string; name: string; initials: string; role?: string }
  done?: { title: string; description: ReactNode; actions?: { label: string; icon?: IconName; variant?: 'outline' | 'ghost'; onClick: () => void }[] }
}

const words = {
  en: {
    confidence: (agent: string) => `${agent}’s confidence`,
    verified: 'Verified',
    preparedBy: 'Prepared by',
    chain: 'Steps of the chain',
    checks: 'Checks',
    working: 'Working',
    loading: 'Loading',
    asks: 'Asks a person to confirm',
    decidedBy: 'Decided by',
    signers: 'Who signs',
    confirm: { title: 'An agent is asking', allowIt: 'Allow it?', deny: 'Don’t allow', allow: 'Allow' } satisfies ConfirmLabels,
  },
  it: {
    confidence: (agent: string) => `Affidabilità di ${agent}`,
    verified: 'Verificato',
    preparedBy: 'Preparato da',
    chain: 'Passi della catena',
    checks: 'Controlli',
    working: 'In corso',
    loading: 'Caricamento',
    asks: 'Chiede la conferma di una persona',
    decidedBy: 'Deciso da',
    signers: 'Chi firma',
    confirm: { title: 'Un agente chiede', allowIt: 'Lo permetti?', deny: 'Non permettere', allow: 'Permetti' } satisfies ConfirmLabels,
  },
}

const badgeOf: Record<Tone, 'success' | 'secondary' | 'info' | 'warning' | 'destructive'> = { success: 'success', neutral: 'secondary', info: 'info', warning: 'warning', danger: 'destructive' }
const checkIcon = { success: 'circle-check', warning: 'triangle-alert', danger: 'circle-x' } as const

// The questions the approval cards on screen guard, by card: an agent's question shows in the card it belongs to.
// One asked by something else on the page shows in the first card, so the person always sees it.
const guarded = new Map<string, string>()

/** The in-page approval, shown only in the card whose action the agent pressed. */
function InlineConfirm({ confirm }: { confirm: string }) {
  const said = words[useBlockLang()]
  const id = useId()
  useEffect(() => {
    guarded.set(id, confirm)
    return () => {
      guarded.delete(id)
    }
  }, [id, confirm])
  const question = useSyncExternalStore(subscribe, currentQuestion, () => null)
  const first = guarded.keys().next().value === id
  const mine = question !== null && (question.message === confirm || (first && ![...guarded.values()].includes(question.message)))
  return (
    <div hidden={!mine}>
      <AgentConfirmInline labels={said.confirm} />
    </div>
  )
}

/** The stacked decision (boards R2v, R2c): signers, a filing, the note, the action and who decides. */
function Stacked({ stacked, primary, loading }: { stacked: StackedDecision; primary: ApprovalCardProps['primary']; loading?: boolean }) {
  const said = words[useBlockLang()]
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState(false)
  const commit = async () => {
    setWorking(true)
    try {
      await primary.onClick()
    } finally {
      setWorking(false)
    }
  }
  const { signers, filing, note, tone = 'default', dock, dialog, others, decider, done } = stacked
  return (
    <div className="grid gap-3.5">
      {done && (
        <Alert variant="success" appearance="soft">
          <Icon name="circle-check" />
          <AlertTitle>{done.title}</AlertTitle>
          <AlertDescription measure="prose">{done.description}</AlertDescription>
        </Alert>
      )}
      {signers && (
        <ItemGroup bleed aria-label={said.signers}>
          {signers.map((signer, index) => (
            <Fragment key={signer.name}>
              {index > 0 && <ItemSeparator />}
              <Item size="sm">
                <ItemMedia>
                  <Avatar size="default" aria-hidden="true">
                    <AvatarFallback>{signer.initials}</AvatarFallback>
                  </Avatar>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{signer.name}</ItemTitle>
                  <ItemDescription>{signer.detail}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={badgeOf[signer.state.tone ?? 'neutral']}>{signer.state.label}</Badge>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      )}
      {filing && (
        <Item variant="outline" size="sm">
          <ItemContent>
            <ItemTitle>{filing.title}</ItemTitle>
            <ItemDescription>{filing.detail}</ItemDescription>
          </ItemContent>
          {filing.status && (
            <ItemActions>
              <Badge variant={badgeOf[filing.status.tone ?? 'neutral']}>{filing.status.label}</Badge>
            </ItemActions>
          )}
        </Item>
      )}
      {done ? (
        done.actions?.map((action) => (
          <Button key={action.label} variant={action.variant ?? 'outline'} className="w-full" onClick={action.onClick}>
            {action.icon && <Icon name={action.icon} />}
            {action.label}
          </Button>
        ))
      ) : (
        <>
          {note && <p className="m-0 text-caption text-muted-foreground">{note}</p>}
          <div className={dock ? 'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-border-muted max-md:bg-background max-md:p-4' : undefined}>
            <Button
              className="w-full"
              variant={tone === 'destructive' ? 'destructive' : 'default'}
              disabled={primary.disabled || working || loading}
              // With a dialog the button only opens it: the dialog's own button commits, and asks an agent's person.
              data-agent-confirm={dialog ? undefined : primary.confirm}
              onClick={dialog ? () => setOpen(true) : commit}
            >
              {working ? <Spinner size="text" aria-label={said.working} /> : primary.icon && <Icon name={primary.icon} />}
              {primary.label}
            </Button>
          </div>
          {others?.map((action) => (
            <Button key={action.label} variant="ghost" className="w-full" onClick={action.onClick}>
              {action.label}
            </Button>
          ))}
          {!dialog && <InlineConfirm confirm={primary.confirm} />}
        </>
      )}
      {decider && (
        <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Avatar size="sm" aria-hidden="true">
            <AvatarFallback>{decider.initials}</AvatarFallback>
          </Avatar>
          {decider.verb} <span className="font-label text-foreground">{decider.name}</span>
          {decider.role && <span>· {decider.role}</span>}
        </span>
      )}
      {dialog && (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{dialog.title}</AlertDialogTitle>
              <AlertDialogDescription>{dialog.description}</AlertDialogDescription>
            </AlertDialogHeader>
            {dialog.aside && <p className="m-0 rounded-input bg-accent px-3 py-2.5 text-caption text-muted-foreground">{dialog.aside}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel>{dialog.cancel}</AlertDialogCancel>
              <AlertDialogAction
                variant={tone === 'destructive' ? 'destructive' : 'default'}
                data-agent-confirm={primary.confirm}
                onClick={() => {
                  setOpen(false)
                  void commit()
                }}
              >
                {dialog.confirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}

/** The figures across the top, each on a quiet tile. */
function Figures({ figures, size, phone, across }: { figures: NonNullable<ApprovalCardProps['figures']>; size?: 'xs'; phone?: NonNullable<ApprovalCardProps['figures']>; /** Three across on every screen, a phone's tiles smaller (G4). */ across?: boolean }) {
  const row = (list: NonNullable<ApprovalCardProps['figures']>, className: string) => (
    <div className={className}>
      {list.map((figure) => (
        <div key={figure.label} className={across ? 'min-w-0 rounded-input bg-accent px-3 py-2.5 max-md:px-2.5 max-md:py-2' : 'rounded-input bg-accent px-3 py-2.5'}>
          <Stat size={across ? 'compact' : (size ?? 'sm')}>
            <StatLabel>{figure.label}</StatLabel>
            {/* A value longer than its tile wraps at its spaces instead of running out of the card. */}
            <StatValue className="whitespace-normal">{figure.value}</StatValue>
          </Stat>
        </div>
      ))}
    </div>
  )
  if (across) return row(figures, 'grid grid-cols-3 gap-3 max-md:gap-2')
  if (!phone) return row(figures, 'grid gap-3 grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]')
  return (
    <>
      {row(figures, 'grid gap-3 grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] max-md:hidden')}
      {row(phone, 'grid grid-cols-2 gap-2 md:hidden')}
    </>
  )
}

/** The card while it loads, laid out as it will be: each part it is given, skeletons where its words and figures go. */
function FaithfulSkeleton({ title, attribution, attributionBelow, figures, children, step, details, secondary, primary, asksPerson, credits, band, phone, detailsSize }: ApprovalCardProps) {
  const said = words[useBlockLang()]
  const titleId = useId()
  const facts = details?.every((detail) => detail.icon)
  const byline = attribution && (
    <span className="flex min-w-0 items-center gap-2" aria-hidden="true">
      <Skeleton className="size-5 flex-none" />
      <Skeleton className="h-2.5 w-20" />
      <Skeleton className="h-0.5 w-8" />
      <Skeleton shape="circle" className="size-2 flex-none" />
      <Skeleton className="h-2.5 w-12" />
    </span>
  )
  const away = (on?: unknown) => (on ? 'max-md:hidden' : undefined)
  const creditsBlock = credits?.preparedBy && (
    <div className="grid gap-2" aria-hidden="true">
      <span className="flex items-center gap-2 text-caption text-muted-foreground">
        {credits.inline ? (
          <span className={away(phone?.plainCredits)}>{said.preparedBy}</span>
        ) : (
          <span className={away(phone?.plainCredits)}>
            <Skeleton className="h-2.5 w-16" />
          </span>
        )}
        {byline}
      </span>
      {credits.decidedBy && (
        <span className="flex items-center gap-2">
          <Skeleton shape="circle" className="size-5" />
          <Skeleton className="h-2.5 w-14" />
          <Skeleton className="h-2.5 w-28" />
        </span>
      )}
    </div>
  )
  const decision = (
    <>
      {phone?.summary && (
        <div className="grid gap-2 md:hidden" aria-hidden="true">
          <Skeleton className="h-2.5 w-43 max-w-full" />
          <Skeleton className="h-2.5 w-37 max-w-full" />
        </div>
      )}
      {phone?.attributionAfter && byline && <div className="md:hidden">{byline}</div>}
      {step && (
        <span className={cn('flex items-center justify-between gap-2', away(phone?.summary))} aria-hidden="true">
          <Skeleton className="h-3 w-18" />
          <Skeleton shape="pill" className="h-5 w-34" />
        </span>
      )}
      {details && (
        <div className={cn('grid gap-2.5', away(phone?.summary))} aria-hidden="true">
          {details.map((detail, index) =>
            facts ? (
              <span key={detail.label} className="flex items-center gap-2.5 text-muted-foreground">
                {detail.icon && <Icon name={detail.icon} size={14} />}
                <span className={['w-58 max-w-full', 'w-90 max-w-full', 'w-84 max-w-full'][index % 3]}>
                  <Skeleton className="h-2.5 w-full" />
                </span>
              </span>
            ) : (
              <span key={detail.label} className="grid grid-cols-[140px_minmax(0,1fr)] items-center max-md:grid-cols-1 max-md:gap-1.5">
                <Skeleton className="h-2.5 w-14" />
                <span className={['w-54 max-w-full', 'w-52 max-w-full', 'w-74 max-w-full'][index % 3]}>
                  <Skeleton className="h-2.5 w-full" />
                </span>
              </span>
            ),
          )}
        </div>
      )}
      <div
        className={cn(
          band ? 'flex flex-wrap items-center gap-x-4 gap-y-2 max-md:grid max-md:justify-items-center' : 'flex flex-wrap items-center gap-x-4 gap-y-2',
          phone?.dock && 'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-border-muted max-md:bg-background max-md:p-4',
        )}
        aria-hidden="true"
      >
        <Skeleton shape="field" className={band || phone?.dock ? 'w-36 max-md:w-full' : 'w-36'} />
        {secondary?.map((action) =>
          action.look === 'link' && !action.end ? (
            <span key={action.label} className={cn('text-caption underline underline-offset-2', away(phone?.dock))}>
              {action.label}
            </span>
          ) : action.look === 'link' ? (
            <span key={action.label} className={cn('ms-auto', away(phone?.dock))}>
              <Skeleton className="h-2.5 w-14" />
            </span>
          ) : (
            <span key={action.label} className={away(phone?.dock || action.phone === false)}>
              <Skeleton shape="field" className="w-38" />
            </span>
          ),
        )}
      </div>
      {primary.irreversible && <Skeleton className="h-2.5 w-105 max-w-full" />}
      {asksPerson && (
        <span className="flex items-center gap-2 text-muted-foreground" aria-hidden="true">
          <Icon name="shield-check" size={14} />
          <Skeleton className="h-2.5 w-45" />
        </span>
      )}
      {credits?.inline && creditsBlock}
    </>
  )
  return (
    <Card size="sm" role="region" aria-labelledby={titleId} aria-busy="true" className="min-w-0">
      <CardHeader>
        <CardTitle id={titleId} className="sr-only">{`${said.loading}: ${title}`}</CardTitle>
        <div aria-hidden="true" className="col-[1] grid gap-2.5 py-1">
          <Skeleton className="h-3 w-30" />
          {phone?.description !== null && <Skeleton className={attributionBelow ? 'h-2.5 w-86 max-w-full' : 'h-2.5 w-34 max-w-full'} />}
          {phone?.description === null && <Skeleton className="h-2.5 w-34 max-md:hidden" />}
        </div>
        {attributionBelow && byline && <div className={cn('col-[1] pt-2', away(phone?.attributionAfter))}>{byline}</div>}
        {attribution && !attributionBelow && <CardAction className={phone?.attributionAfter ? 'max-md:hidden' : undefined}>{byline}</CardAction>}
        {phone?.value && (
          <CardAction className="md:hidden" aria-hidden="true">
            <Skeleton className="h-3 w-14" />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          {figures &&
            [figures, phone?.figures].map(
              (list, index) =>
                list && (
                  <div key={index} className={cn(index === 0 ? 'grid gap-3 grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]' : 'grid grid-cols-2 gap-2 md:hidden', index === 0 && away(phone?.figures))} aria-hidden="true">
                    {list.map((figure) => (
                      <div key={figure.label} className="grid gap-2 rounded-input bg-accent px-3 py-3.5">
                        <Skeleton className="h-2.5 w-14" />
                        <Skeleton className="h-2.5 w-16" />
                      </div>
                    ))}
                  </div>
                ),
            )}
          {phone?.children === false ? <div className="max-md:hidden">{children}</div> : children}
          {band ? <div className="-mx-5 -mb-5 grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-border-muted px-5 pt-4 pb-5">{decision}</div> : detailsSize === 'sm' ? <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{decision}</div> : decision}
        </div>
      </CardContent>
      {creditsBlock && !credits?.inline && <CardFooter>{creditsBlock}</CardFooter>}
    </Card>
  )
}

/**
 * A batch an agent prepared, for a person to check and confirm: who prepared it, the figures, the chain of who did
 * what, the summary, the checks with their outcome, and the one action that commits it, with the agent's approval
 * asked inside the card and what can't be undone said before. Salaries, an F24, a week of shifts and a group's
 * payroll are all this card.
 */
function ApprovalCard(props: ApprovalCardProps) {
  const { title, description, status, attribution, figures, chain, children, details, checks, primary, secondary, decided, loading, step, asksPerson, credits, stacked, foot, attributionBelow, figureSize, detailsSize, band, confirmIn, phone, footNote, checksAt, figuresAcross } = props
  const lang = useBlockLang()
  const said = words[lang]
  const titleId = useId()
  const [working, setWorking] = useState(false)
  if (loading && props.faithful) return <FaithfulSkeleton {...props} />
  const byline = attribution && (
    <AgentAttribution>
      <AgentAttributionAuthor initials={attribution.initials}>{attribution.agent}</AgentAttributionAuthor>
      {attribution.confidence !== undefined && <AgentAttributionConfidence value={attribution.confidence} label={said.confidence(attribution.agent)} />}
      {attribution.verified && <AgentAttributionVerified verified>{said.verified}</AgentAttributionVerified>}
    </AgentAttribution>
  )
  const facts = details?.every((detail) => detail.icon)
  const creditsBlock = credits && (credits.preparedBy || credits.decidedBy) && (
    <div className="grid w-full gap-2">
      {credits.preparedBy && (
        <AgentAttribution>
          {!credits.plain && <span className={phone?.plainCredits ? 'text-caption text-muted-foreground max-md:hidden' : 'text-caption text-muted-foreground'}>{said.preparedBy}</span>}
          <AgentAttributionAuthor initials={credits.preparedBy.initials}>{credits.preparedBy.agent}</AgentAttributionAuthor>
          {credits.preparedBy.confidence !== undefined && <AgentAttributionConfidence value={credits.preparedBy.confidence} label={said.confidence(credits.preparedBy.agent)} />}
          {credits.preparedBy.verified && <AgentAttributionVerified verified>{said.verified}</AgentAttributionVerified>}
        </AgentAttribution>
      )}
      {credits.decidedBy && (
        <span className="flex items-center gap-2 text-caption text-muted-foreground">
          <Avatar size="sm" aria-hidden="true">
            <AvatarFallback>{credits.decidedBy.initials}</AvatarFallback>
          </Avatar>
          {said.decidedBy} <span className="font-label text-foreground">{credits.decidedBy.name}</span> ·{' '}
          {phone?.decidedWhen ? (
            <>
              <span className="max-md:hidden">{credits.decidedBy.when}</span>
              <span className="md:hidden">{phone.decidedWhen}</span>
            </>
          ) : (
            credits.decidedBy.when
          )}
        </span>
      )}
    </div>
  )
  // The step, its details, the checks and the action: the decision, under a hairline of its own with `band`.
  const decision = (
    <>
      {phone?.summary && <div className="grid gap-1 text-caption md:hidden">{phone.summary}</div>}
      {phone?.attributionAfter && byline && <div className="md:hidden">{byline}</div>}
      {step && (
        <span className={phone?.summary ? 'flex flex-wrap items-center justify-between gap-2 max-md:hidden' : 'flex flex-wrap items-center justify-between gap-2'}>
          <span className="font-label">{step.title}</span>
          {step.status && <Badge variant={badgeOf[step.status.tone ?? 'neutral']}>{step.status.label}</Badge>}
        </span>
      )}
      {details && facts && (
        <ul className="m-0 grid list-none gap-2.5 p-0 text-caption">
          {details.map((detail) => (
            <li key={detail.label} className="flex items-start gap-2.5">
              <span className="mt-px flex text-muted-foreground">{detail.icon && <Icon name={detail.icon} size={14} />}</span>
              <span>
                <span className="sr-only">{detail.label}: </span>
                {detail.value}
              </span>
            </li>
          ))}
        </ul>
      )}
      {details && !facts && (
        <dl className={cn(detailsSize === 'sm' ? 'm-0 grid grid-cols-[140px_minmax(0,1fr)] gap-x-0 gap-y-2 text-caption max-md:grid-cols-[auto_minmax(0,1fr)] max-md:gap-x-4' : 'm-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm', phone?.summary && 'max-md:hidden!')}>
          {details.map((detail) => (
            <Fragment key={detail.label}>
              <dt className="text-muted-foreground">{detail.label}</dt>
              <dd className="m-0">{detail.value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      {checks && checksAt !== 'top' && (
        <ul aria-label={said.checks} className="m-0 grid list-none gap-1.5 p-0 text-sm">
          {checks.map((check) => (
            <li key={check.label} className="flex items-start gap-2">
              <span className={check.tone === 'success' ? 'mt-0.5 flex text-(--success)' : check.tone === 'warning' ? 'mt-0.5 flex text-(--warning)' : 'mt-0.5 flex text-destructive'}>
                <Icon name={checkIcon[check.tone]} size={16} />
              </span>
              <span>{check.label}</span>
            </li>
          ))}
        </ul>
      )}
      {stacked ? (
        <Stacked stacked={stacked} primary={primary} loading={loading} />
      ) : foot ? null : decided ? (
        <p role="status" className="m-0 flex items-center gap-2 text-sm">
          <span className="flex text-(--success)">
            <Icon name="circle-check" size={16} />
          </span>
          {decided}
        </p>
      ) : (
        <div className={phone?.dock && !primary.irreversible && !asksPerson ? 'grid gap-3 max-md:contents' : 'grid gap-3'}>
          <div
            className={cn(
              band ? 'flex flex-wrap items-center gap-x-4 gap-y-2 max-md:grid max-md:justify-items-center' : 'flex flex-wrap items-center gap-2',
              phone?.dock && 'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-border-muted max-md:bg-background max-md:p-4',
            )}
          >
            <Button
              disabled={primary.disabled || working || loading}
              className={band || phone?.dock ? 'max-md:w-full' : undefined}
              data-agent-confirm={primary.confirm}
              onClick={async () => {
                setWorking(true)
                try {
                  await primary.onClick()
                } finally {
                  setWorking(false)
                }
              }}
            >
              {working ? <Spinner size="text" aria-label={said.working} /> : primary.icon && <Icon name={primary.icon} />}
              {primary.label}
            </Button>
            {primary.beside && <span className="min-w-0 flex-[1_1_14rem] text-caption text-muted-foreground">{primary.beside}</span>}
            {secondary?.map((action) => {
              const away = action.phone === false || phone?.dock ? 'max-md:hidden' : undefined
              return action.look === 'link' ? (
                <Button key={action.label} variant="link" size="inline" className={cn(action.end && 'ms-auto', away)} aria-label={action.name} onClick={action.onClick}>
                  {action.label}
                </Button>
              ) : (
                <Button key={action.label} variant="outline" className={away} aria-label={action.name} onClick={action.onClick}>
                  {action.label}
                </Button>
              )
            })}
          </div>
          {primary.irreversible &&
            (phone?.irreversible ? (
              <>
                <p className="m-0 text-caption text-muted-foreground max-md:hidden">{primary.irreversible}</p>
                <p className="m-0 text-caption text-muted-foreground md:hidden">{phone.irreversible}</p>
              </>
            ) : (
              <p className="m-0 text-caption text-muted-foreground">{primary.irreversible}</p>
            ))}
          {asksPerson && (
            <p className="m-0 flex items-center gap-2 text-caption text-muted-foreground">
              <Icon name="shield-check" size={14} />
              {said.asks}
            </p>
          )}
          {confirmIn !== 'dialog' && <InlineConfirm confirm={primary.confirm} />}
        </div>
      )}
      {credits?.inline && creditsBlock}
    </>
  )
  return (
    <Card size="sm" role="region" aria-labelledby={titleId} className="min-w-0">
      <CardHeader>
        <CardTitle id={titleId}>{title}</CardTitle>
        {description && <CardDescription className={phone?.description !== undefined ? 'max-md:hidden' : undefined}>{description}</CardDescription>}
        {phone?.description && <CardDescription className="md:hidden">{phone.description}</CardDescription>}
        {attributionBelow && byline && <div className={phone?.attributionAfter ? 'col-[1] pt-2 max-md:hidden' : 'col-[1] pt-2'}>{byline}</div>}
        {((attribution && !attributionBelow) || status) && (
          <CardAction className={phone?.attributionAfter ? 'max-md:hidden' : undefined}>{attribution && !attributionBelow ? byline : status && <Badge variant={badgeOf[status.tone ?? 'neutral']}>{status.label}</Badge>}</CardAction>
        )}
        {phone?.value && (
          <CardAction className="md:hidden">
            <span className="font-label tabular-nums">{phone.value}</span>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {band && !loading ? (
          <div className="grid gap-5">
            {figures && <Figures figures={figures} size={figureSize} phone={phone?.figures} />}
            {phone?.children === false ? <div className="max-md:hidden">{children}</div> : children}
            <div className="-mx-5 -mb-5 grid gap-3 border-t border-border-muted px-5 pt-4 pb-5">{decision}</div>
          </div>
        ) : loading ? (
          <div role="status" aria-label={`${said.loading}: ${title}`} className="grid gap-3">
            <div className="flex gap-6">
              {[0, 1, 2].map((one) => (
                <div key={one} className="grid gap-1.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-6 w-24" />
                </div>
              ))}
            </div>
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        ) : (
          <div className="grid gap-5">
            {figures && <Figures figures={figures} size={figureSize} phone={phone?.figures} across={figuresAcross} />}
            {chain && (
              <ol aria-label={said.chain} className="m-0 grid list-none gap-3 p-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]">
                {chain.map((step) => (
                  <Item key={step.who} variant="outline" size="sm" className="flex-col items-start" render={<li />}>
                    <span className="flex items-center gap-2">
                      <Avatar size="sm" aria-hidden="true">
                        <AvatarFallback>{step.initials}</AvatarFallback>
                      </Avatar>
                      <ItemTitle>{step.who}</ItemTitle>
                    </span>
                    <ItemDescription>{step.what}</ItemDescription>
                    <Badge variant={badgeOf[step.state.tone ?? 'neutral']} size="sm">
                      {step.state.label}
                    </Badge>
                  </Item>
                ))}
              </ol>
            )}
            {checks && checksAt === 'top' && (
              <ul aria-label={said.checks} className="m-0 -mt-1 grid list-none gap-1.5 p-0 text-caption">
                {checks.map((check) => (
                  <li key={check.label} className={check.tone === 'warning' ? 'flex items-center gap-2 text-(--warning)' : check.tone === 'danger' ? 'flex items-center gap-2 text-destructive' : 'flex items-center gap-2'}>
                    <span className={check.tone === 'success' ? 'flex text-(--success)' : 'flex'}>
                      <Icon name={check.tone === 'success' ? 'check' : checkIcon[check.tone]} size={14} />
                    </span>
                    <span>{check.label}</span>
                  </li>
                ))}
              </ul>
            )}
            {children}
            {/* Small details keep close to their step and to the action, as the board has them (B6). */}
            {detailsSize === 'sm' ? <div className="grid gap-2.5">{decision}</div> : decision}
          </div>
        )}
      </CardContent>
      {foot && !loading && (
        <CardFooter>
          <div className="grid w-full gap-3">
            <div className="flex flex-wrap items-center justify-end gap-2 max-md:[&>button]:flex-1">
              {footNote && <p className="m-0 me-auto text-caption text-muted-foreground max-md:hidden">{footNote}</p>}
              {secondary?.map((action) => (
                <Button key={action.label} variant="ghost" size="sm" className={action.phone === false ? 'max-md:hidden' : undefined} aria-label={action.name} onClick={action.onClick}>
                  {action.icon && <Icon name={action.icon} />}
                  {action.label}
                </Button>
              ))}
              {decided ? (
                <p role="status" className="m-0 flex items-center gap-2 text-sm">
                  <span className="flex text-(--success)">
                    <Icon name="circle-check" size={16} />
                  </span>
                  {decided}
                </p>
              ) : (
                <Button
                  variant={primary.variant ?? 'default'}
                  size={footNote ? 'default' : 'sm'}
                  disabled={primary.disabled || working}
                  data-agent-confirm={primary.confirm}
                  onClick={async () => {
                    setWorking(true)
                    try {
                      await primary.onClick()
                    } finally {
                      setWorking(false)
                    }
                  }}
                >
                  {working ? <Spinner size="text" aria-label={said.working} /> : primary.icon && <Icon name={primary.icon} />}
                  {primary.label}
                </Button>
              )}
            </div>
            {confirmIn !== 'dialog' && <InlineConfirm confirm={primary.confirm} />}
          </div>
        </CardFooter>
      )}
      {creditsBlock && !credits?.inline && <CardFooter>{creditsBlock}</CardFooter>}
    </Card>
  )
}

export { ApprovalCard }
export type { ApprovalAttribution, ApprovalCardProps }
