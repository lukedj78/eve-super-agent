'use client'

import { createContext, use, useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { Avatar, AvatarFallback } from '@eve-super-agent/ui/components/avatar'
import { Button } from '@eve-super-agent/ui/components/button'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue, type MeterTone } from '@eve-super-agent/ui/components/meter'
import { Tooltip, TooltipContent, TooltipTrigger } from '@eve-super-agent/ui/components/tooltip'

type AgentAttributionSize = 'default' | 'compact' | 'mini'

// The size the parts read: `mini` draws the author as its mark alone, its name in a tooltip.
const SizeContext = createContext<AgentAttributionSize>('default')

/**
 * Who prepared a piece of work, how sure the bot is and whether the super agent checked it, with the way back:
 * «Prepared by Payroll bot · 92% · Checked · Undo the agent's changes». It is read, not set: an agent reads it from
 * the page, and its Undo carries `data-agent-hidden`, since an agent never undoes its own steps. All words are props,
 * so the component stays in the reader's language. `compact` fits a table row or an Alert's line: the avatar, the
 * name and the confidence only. `mini` fits a narrow column: the mark, the bar and the percentage; the name shows in
 * the mark's tooltip and stays in the text a screen reader and an agent read.
 */
function AgentAttribution({ size = 'default', className, ...props }: ComponentProps<'div'> & { size?: AgentAttributionSize }) {
  return (
    <SizeContext value={size}>
      <div
        data-slot="agent-attribution"
        data-size={size}
        className={cn(
          'group/attribution inline-flex max-w-full flex-wrap items-center gap-x-(--space-8) gap-y-1 text-caption leading-label text-muted-foreground',
          'data-[size=compact]:flex-nowrap data-[size=compact]:whitespace-nowrap data-[size=mini]:flex-nowrap data-[size=mini]:whitespace-nowrap',
          className,
        )}
        {...props}
      />
    </SizeContext>
  )
}

type AgentAttributionAuthorKind = 'bot' | 'super' | 'person'

type AgentAttributionAuthorProps = Omit<ComponentProps<'span'>, 'children'> & {
  /** `bot` (a scripted bot), `super` (the super agent, drawn filled) or `person`. */
  kind?: AgentAttributionAuthorKind
  /** Two letters for the mark, like "Pa" for the Payroll bot. */
  initials: string
  /** The words before the name, like "Prepared by". */
  prefix?: ReactNode
  /** The author's name. */
  children: ReactNode
}

/** The author: a small mark (square for an agent, filled for the super agent, round for a person) and the name. */
function AgentAttributionAuthor({ kind = 'bot', initials, prefix, className, children, ...props }: AgentAttributionAuthorProps) {
  const mini = use(SizeContext) === 'mini'
  const mark = (
    <Avatar
      size="default"
      shape={kind === 'person' ? 'circle' : 'square'}
      aria-hidden="true"
      className={cn(
        '[--avatar-size:20px] text-[0.625rem] data-[size=default]:[--avatar-size:20px] data-[size=default]:text-[0.625rem]',
        kind === 'super' && 'border-transparent bg-(--primary) text-(--primary-foreground)',
      )}
    >
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  )
  const name = (
    <>
      {prefix && <>{prefix} </>}
      <span className="font-label text-foreground">{children}</span>
    </>
  )
  // The trigger's name when the words are plain text (as they are in a table): "Prepared by Expense bot".
  const nameId = useId()
  const label = typeof children === 'string' && (prefix === undefined || typeof prefix === 'string') ? [prefix, children].filter(Boolean).join(' ') : undefined
  if (mini)
    // The mark is the tooltip's trigger and holds the name out of sight: a pointer or the keyboard shows it, a screen
    // reader reads it. The trigger is the page's, not a control an agent needs (`data-agent-hidden`): the agent reads
    // who did the work from the record, and a column of marks would give it one name many times.
    return (
      <span data-slot="agent-attribution-author" data-kind={kind} className={cn('inline-flex flex-none items-center', className)} {...props}>
        <Tooltip>
          {/* role="img": a span may not carry a name (aria-label) or a description (the tooltip's aria-describedby)
              without a role, and axe fails it. Words that aren't plain text name it through the hidden copy. */}
          <TooltipTrigger
            data-agent-hidden=""
            inline
            className="inline-flex"
            role="img"
            aria-label={label}
            aria-labelledby={label === undefined ? nameId : undefined}
            render={<span tabIndex={0} />}
          >
            {mark}
            {label === undefined && <span id={nameId} className="sr-only">{name}</span>}
          </TooltipTrigger>
          {/* Plain words: the tooltip's own ink, not the page's foreground, which disappears on its dark fill. */}
          <TooltipContent>
            {prefix && <>{prefix} </>}
            {children}
          </TooltipContent>
        </Tooltip>
      </span>
    )
  return (
    <span data-slot="agent-attribution-author" data-kind={kind} className={cn('inline-flex min-w-0 items-center gap-1.5', className)} {...props}>
      {mark}
      <span className="min-w-0">{name}</span>
    </span>
  )
}

type AgentAttributionConfidenceProps = {
  /** How sure the bot is, from 0 to 1. */
  value: number
  /** The meter's name for a screen reader, like "Confidence". */
  label: string
  /** Under this the bar turns to warning (0.8 by default); under `danger` (0.4) to danger. */
  warning?: number
  danger?: number
  className?: string
}

/** How sure the bot is: a short bar and the percentage, warning under the threshold and danger under 40%. */
function AgentAttributionConfidence({ value, label, warning = 0.8, danger = 0.4, className }: AgentAttributionConfidenceProps) {
  const tone: MeterTone = value < danger ? 'danger' : value < warning ? 'warning' : 'default'
  return (
    <Meter
      value={value}
      max={1}
      tone={tone}
      format={{ style: 'percent', maximumFractionDigits: 0 }}
      data-slot="agent-attribution-confidence"
      className={cn('inline-grid w-auto grid-cols-[auto_auto] items-center gap-x-1.5 gap-y-0', className)}
    >
      <MeterLabel className="sr-only">{label}</MeterLabel>
      {/* The empty part shows at a glance how much is missing: the design's faint track read as full at 94%. */}
      <MeterTrack className="col-span-1 h-1 w-9 bg-[color-mix(in_oklab,var(--foreground)_20%,transparent)]">
        <MeterIndicator />
      </MeterTrack>
      <MeterValue className="text-caption text-muted-foreground" />
    </Meter>
  )
}

/** Whether the super agent checked the work: a check in the success tone, or a warning when it hasn't yet. */
function AgentAttributionVerified({ verified, className, children, ...props }: ComponentProps<'span'> & { verified: boolean }) {
  return (
    <span
      data-slot="agent-attribution-verified"
      data-verified={verified ? '' : undefined}
      className={cn(
        'inline-flex items-center gap-1 text-(--warning) data-verified:text-(--success) group-data-[size=compact]/attribution:hidden group-data-[size=mini]/attribution:hidden',
        className,
      )}
      {...props}
    >
      <Icon name={verified ? 'circle-check' : 'circle-alert'} className="size-3 [--icon-size:12px]" />
      {children}
    </span>
  )
}

/**
 * The way back: undoes the agent's changes. A person's control only: it carries `data-agent-hidden`, so an agent can
 * read the work but never undo its own steps.
 */
function AgentAttributionUndo({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="agent-attribution-undo"
      data-agent-hidden=""
      variant="link"
      size="xs"
      className={cn('text-caption text-foreground group-data-[size=compact]/attribution:hidden group-data-[size=mini]/attribution:hidden', className)}
      {...props}
    />
  )
}

export { AgentAttribution, AgentAttributionAuthor, AgentAttributionConfidence, AgentAttributionUndo, AgentAttributionVerified }
export type { AgentAttributionAuthorKind, AgentAttributionAuthorProps, AgentAttributionConfidenceProps, AgentAttributionSize }
