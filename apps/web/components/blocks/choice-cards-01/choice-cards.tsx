'use client'

import { useId, type ReactNode } from 'react'
import {
  AgentAttribution,
  AgentAttributionAuthor,
  AgentAttributionConfidence,
  AgentAttributionVerified,
} from '@eve-super-agent/ui/components/agent-attribution'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Button } from '@eve-super-agent/ui/components/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Checkbox, CheckboxGroup } from '@eve-super-agent/ui/components/checkbox'
import { Empty, EmptyDescription, EmptyHeader } from '@eve-super-agent/ui/components/empty'
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@eve-super-agent/ui/components/field'
import { Icon, type IconName } from '@eve-super-agent/ui/components/icon'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@eve-super-agent/ui/components/item'
import { Label } from '@eve-super-agent/ui/components/label'
import { RadioGroup, RadioGroupItem } from '@eve-super-agent/ui/components/radio-group'
import { Skeleton } from '@eve-super-agent/ui/components/skeleton'
import { Slider, SliderControl, SliderRange, SliderThumb, SliderTrack, SliderValue } from '@eve-super-agent/ui/components/slider'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { useBlockLang } from '../_shared/block-lang'

type ChoiceOption = {
  value: string
  title: string
  description?: ReactNode
  /** What kind it is, said small above the title ("Notebook"); in a catalogue, a badge at the tile's corner. */
  kind?: string
  /** In a catalogue: the model's details, said small at the tile's top ("14″ · 16 GB"). */
  spec?: string
  icon?: IconName
  /** A second line under the description: what's included, a caution. */
  note?: ReactNode
  /** A figure at the end: a price, a rate ("€39", "a month"). */
  price?: { amount: string; per?: string }
  /** "Recommended" and why, or a word of caution ("To check"). */
  badge?: { label: string; tone?: 'success' | 'info' | 'warning' }
  /** In a list of rows: a word at the row's end on who or what it comes from ("Started by Giorgio"). */
  tag?: { label: string; tone?: 'success' | 'info' | 'warning' }
  /** It can't be chosen, and the reason is said on the card. */
  disabled?: boolean
  /** In a list of rows: the title a phone shows instead, shorter ("C2 · specialised"). */
  short?: string
  /** `false`: a phone leaves this row out, to keep the few around the choice (F1's levels). */
  phone?: false
}

type ChoiceFilter = { id: string; title: string; options: { value: string; label: string; count: number }[] }
type ChoiceAttribution = { agent: string; initials: string; note?: string; confidence?: number; verified?: boolean }

type ChoiceCardsProps = {
  title: string
  description?: ReactNode
  /** Undefined while they load. */
  options?: ChoiceOption[]
  /** More than one at a time (checkbox cards); one otherwise (radio cards). */
  multiple?: boolean
  value?: string[]
  onValueChange?: (value: string[]) => void
  /** `list` stacks the cards, `grid` sets them side by side (a catalogue). */
  /** `list` stacks the cards, `grid` sets them side by side, `rows` makes them rows of one list, edge to edge. */
  /** `bleed`: rows that run to the card's edges, the chosen one tinted (board R2c). */
  /** `cards`: three to a row, each its icon, its words and the control at its end (board R3n). */
  layout?: 'list' | 'grid' | 'rows' | 'bleed' | 'cards'
  /**
   * Filters beside a catalogue: one group of checkboxes each, with counts, and a range (a monthly fee); the page
   * filters the options.
   */
  filters?: {
    groups: ChoiceFilter[]
    value: Record<string, string[]>
    onChange: (id: string, value: string[]) => void
    range?: { title: string; min: number; max: number; value: [number, number]; onChange: (value: [number, number]) => void; format: Intl.NumberFormatOptions; labels: [string, string] }
    onReset: () => void
    resetLabel: string
  }
  /**
   * A catalogue where each tile has its own action ("Assign") instead of a choice to confirm: no radio, the button
   * does it. `confirm` is what the person approves when an agent presses it.
   */
  pick?: { label: string; name: (option: ChoiceOption) => string; confirm: (option: ChoiceOption) => string; onPick: (option: ChoiceOption) => void }
  /** Who prepared the options: under the title, or at the foot (`at: 'footer'`). */
  attribution?: ChoiceAttribution & { at?: 'header' | 'footer' }
  /** The main action. `irreversible` says, before pressing, what can't be undone; `confirm` is what the person approves when an agent presses it. */
  /** `wide` draws it across the foot, under the notes, as an outline button: a choice to change, not to commit. */
  action?: { label: string; onClick: () => void; disabled?: boolean; irreversible?: ReactNode; confirm?: string; wide?: boolean }
  /** A note at the foot: what the law says, who decides. */
  footer?: ReactNode
  /** `false`: a phone leaves the note at the foot to a computer (F1). */
  phoneFooter?: false
  /** The description a phone shows instead, shorter. */
  phoneDescription?: ReactNode
  /** A quiet badge between the description and the rows, about the chosen one ("Proposed", F1). */
  lead?: string
  /**
   * With `bleed` rows, the board's loading state instead of plain blocks (F1-loading): the head, `rows` rows with their
   * control, words and figure, the `chosen` one tinted, `phoneRows` of them on a phone, the signature and the note.
   */
  skeleton?: { rows: number; chosen?: number; phoneRows?: number }
  empty?: string
}

const words = {
  en: { loading: 'Loading', confidence: (agent: string) => `${agent}’s confidence`, verified: 'Verified', filters: (title: string) => `Filters: ${title}`, nothing: 'No option matches these filters.' },
  it: { loading: 'Caricamento', confidence: (agent: string) => `Affidabilità di ${agent}`, verified: 'Verificato', filters: (title: string) => `Filtri: ${title}`, nothing: 'Nessuna opzione con questi filtri.' },
}

const badgeOf = { success: 'success', info: 'info', warning: 'warning' } as const

/** One option: the whole tile is the label, so a click anywhere chooses it. In a catalogue it stands up: the price goes to its foot. */
function OptionCard({ option, multiple, id, tile, end = false }: { option: ChoiceOption; multiple: boolean; id: string; tile: boolean; end?: boolean }) {
  const titleId = `${id}-${option.value}`
  const control = multiple ? (
    <Checkbox value={option.value} disabled={option.disabled} aria-labelledby={titleId} aria-describedby={`${titleId}-note`} />
  ) : (
    <RadioGroupItem value={option.value} disabled={option.disabled} aria-labelledby={titleId} aria-describedby={`${titleId}-note`} />
  )
  const icon = option.icon && (
    <span className="flex flex-none text-muted-foreground">
      <Icon name={option.icon} size={20} />
    </span>
  )
  const price = option.price && (
    <span className={tile ? 'flex items-baseline gap-1.5' : 'grid flex-none justify-items-end'}>
      <span className="font-mono text-body tabular-nums">{option.price.amount}</span>
      {option.price.per && <span className="text-caption text-muted-foreground">{option.price.per}</span>}
    </span>
  )
  const words = (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <span id={titleId}>{option.title}</span>
        {option.badge && (
          <Badge variant={badgeOf[option.badge.tone ?? 'success']} size="sm">
            {option.badge.label}
          </Badge>
        )}
      </span>
      <FieldDescription id={`${titleId}-note`}>{option.description}</FieldDescription>
      {option.note && <FieldDescription>{option.note}</FieldDescription>}
    </>
  )
  if (tile)
    return (
      <Label variant="card" className="h-full flex-col items-stretch">
        <span className="flex items-center gap-3">
          {control}
          {icon}
          {option.kind && <span className="eyebrow">{option.kind}</span>}
        </span>
        <FieldContent className="flex-1">{words}</FieldContent>
        {price}
      </Label>
    )
  return (
    <Label variant="card" className="h-full">
      {!end && control}
      {icon}
      <FieldContent className="flex-1">
        {option.kind && <span className="eyebrow">{option.kind}</span>}
        {words}
      </FieldContent>
      {price}
      {end && control}
    </Label>
  )
}

/** One option as a row of a list, edge to edge: the control, the title and its reason. */
function OptionRow({ option, multiple, id, chosen }: { option: ChoiceOption; multiple: boolean; id: string; chosen?: boolean }) {
  const titleId = `${id}-${option.value}`
  return (
    <Label variant="row" className={cn('justify-start', option.phone === false && 'max-md:hidden')}>
      {multiple ? (
        <Checkbox value={option.value} disabled={option.disabled} aria-labelledby={titleId} aria-describedby={`${titleId}-note`} />
      ) : (
        <RadioGroupItem value={option.value} disabled={option.disabled} aria-labelledby={titleId} aria-describedby={`${titleId}-note`} />
      )}
      <FieldContent className="flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span id={titleId} className={chosen && option.price ? 'font-label' : undefined}>
            {option.short ? (
              <>
                <span className="max-md:hidden">{option.title}</span>
                <span className="md:hidden">{option.short}</span>
              </>
            ) : (
              option.title
            )}
          </span>
          {option.badge && (
            <Badge variant={badgeOf[option.badge.tone ?? 'success']} size="sm">
              {option.badge.label}
            </Badge>
          )}
        </span>
        {option.description && <FieldDescription id={`${titleId}-note`}>{option.description}</FieldDescription>}
        {option.note && <FieldDescription>{option.note}</FieldDescription>}
      </FieldContent>
      {/* A figure at the row's end: the level's minimum, in bold when it's the one chosen (F1). */}
      {option.price && <span className={cn('flex-none tabular-nums', chosen && 'font-label')}>{option.price.amount}</span>}
      {option.tag && (
        <Badge variant={badgeOf[option.tag.tone ?? 'info']} className="flex-none self-center">
          {option.tag.label}
        </Badge>
      )}
    </Label>
  )
}

/** A catalogue's tile: the model's details and its kind, the name, who it's for, the price, and its own action. */
function PickTile({ option, pick }: { option: ChoiceOption; pick: NonNullable<ChoiceCardsProps['pick']> }) {
  return (
    <Item variant="outline" className="h-full flex-col items-stretch">
      <span className="flex items-center justify-between gap-2">
        {option.spec && <span className="text-caption text-muted-foreground">{option.spec}</span>}
        {option.kind && <Badge variant="secondary">{option.kind}</Badge>}
      </span>
      <ItemContent className="flex-none">
        <ItemTitle>{option.title}</ItemTitle>
        {option.description && <ItemDescription>{option.description}</ItemDescription>}
      </ItemContent>
      {option.price && (
        <span className="flex items-baseline gap-1.5">
          <span className="font-mono text-subheading font-label tabular-nums">{option.price.amount}</span>
          {option.price.per && <span className="text-caption text-muted-foreground">{option.price.per}</span>}
        </span>
      )}
      {option.note && <span className="text-caption text-muted-foreground">{option.note}</span>}
      <span>
        <Button size="sm" variant="outline" aria-label={pick.name(option)} data-agent-confirm={pick.confirm(option)} disabled={option.disabled} onClick={() => pick.onPick(option)}>
          {pick.label}
        </Button>
      </span>
    </Item>
  )
}

function Filters({ filters, label }: { filters: NonNullable<ChoiceCardsProps['filters']>; label: string }) {
  return (
    <aside aria-label={label} className="grid content-start gap-5 rounded-surface border border-border-muted p-4">
      {filters.groups.map((group) => (
        <FieldSet key={group.id}>
          <FieldLegend size="label" id={`filter-${group.id}`}>{group.title}</FieldLegend>
          <CheckboxGroup aria-labelledby={`filter-${group.id}`} value={filters.value[group.id] ?? []} onValueChange={(next) => filters.onChange(group.id, next)}>
            {group.options.map((option) => (
              <Label key={option.value}>
                <Checkbox value={option.value} />
                {option.label} <span className="ms-auto font-mono text-caption tabular-nums text-muted-foreground">{option.count}</span>
              </Label>
            ))}
          </CheckboxGroup>
        </FieldSet>
      ))}
      {filters.range && (
        <Field>
          <Slider value={filters.range.value} min={filters.range.min} max={filters.range.max} step={1} format={filters.range.format} onValueChange={(next) => Array.isArray(next) && filters.range?.onChange([next[0] ?? 0, next[1] ?? 0])}>
            <span className="grid gap-1">
              <FieldLabel>{filters.range.title}</FieldLabel>
              <SliderValue />
            </span>
            <SliderControl>
              <SliderTrack>
                <SliderRange />
                <SliderThumb index={0} aria-label={filters.range.labels[0]} />
                <SliderThumb index={1} aria-label={filters.range.labels[1]} />
              </SliderTrack>
            </SliderControl>
          </Slider>
        </Field>
      )}
      <Button size="sm" variant="outline" onClick={filters.onReset}>
        {filters.resetLabel}
      </Button>
    </aside>
  )
}

/**
 * Choose among options that explain themselves: cards with a title, a reason, a "recommended" badge and a price, one
 * or several at a time, with filters beside them for a catalogue. A pension fund, a device to hand out and the
 * agreements of a company are all this block; the choice that can't be undone says so before it's made.
 */
function ChoiceCards({ title, description, options, multiple = false, value, onValueChange, layout = 'list', filters, pick, attribution, action, footer, phoneFooter, phoneDescription, lead, skeleton, empty }: ChoiceCardsProps) {
  const lang = useBlockLang()
  const said = words[lang]
  const id = useId()
  // The groups keep their own gap; a catalogue only sets its columns.
  const look = layout === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))]' : layout === 'cards' ? 'grid grid-cols-3 max-lg:grid-cols-2 max-sm:grid-cols-1' : undefined
  const cards = options?.map((option) =>
    pick ? <PickTile key={option.value} option={option} pick={pick} /> : layout === 'rows' || layout === 'bleed' ? <OptionRow key={option.value} option={option} multiple={multiple} id={id} chosen={value?.includes(option.value)} /> : <OptionCard key={option.value} option={option} multiple={multiple} id={id} tile={layout === 'grid'} end={layout === 'cards'} />,
  )
  const credit = attribution && (
    <AgentAttribution className={attribution.at === 'footer' ? undefined : 'col-span-full mt-1'}>
      <AgentAttributionAuthor initials={attribution.initials}>{attribution.agent}</AgentAttributionAuthor>
      {attribution.note && <span className="text-caption text-muted-foreground">{attribution.note}</span>}
      {attribution.confidence !== undefined && <AgentAttributionConfidence value={attribution.confidence} label={said.confidence(attribution.agent)} />}
      {attribution.verified && <AgentAttributionVerified verified>{said.verified}</AgentAttributionVerified>}
    </AgentAttribution>
  )
  const atFoot = attribution?.at === 'footer'
  if (!options && skeleton)
    return (
      <Card size="sm" role="status" aria-label={`${said.loading}: ${title}`} className="min-w-0">
        <CardHeader>
          <span className="grid gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </span>
          {lead && (
            <CardAction>
              <Skeleton shape="pill" className="h-5 w-16" />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <div className="-mx-5 grid">
            {Array.from({ length: skeleton.rows }, (_, row) => (
              <span key={row} className={cn('flex items-center gap-3 border-t border-border-muted px-5 py-3 first:border-t-0', row === skeleton.chosen && 'bg-accent', skeleton.phoneRows !== undefined && row >= skeleton.phoneRows && 'max-md:hidden')}>
                <Skeleton shape="circle" className="size-4 flex-none" />
                <Skeleton className="h-3 w-40" />
                <Skeleton className="ms-auto h-3 w-16" />
              </span>
            ))}
          </div>
        </CardContent>
        {(atFoot || footer) && (
          <CardFooter>
            <div className="grid w-full gap-3">
              {atFoot && (
                <span className="flex items-center gap-2">
                  <Skeleton className="size-5" />
                  <Skeleton className="h-2.5 w-24" />
                  <Skeleton className="h-1 w-9" />
                  <Skeleton className="h-2.5 w-16" />
                </span>
              )}
              {footer && <Skeleton className={cn('h-3 w-4/5', phoneFooter === false && 'max-md:hidden')} />}
            </div>
          </CardFooter>
        )}
      </Card>
    )
  const list = !options ? (
    <div role="status" aria-label={`${said.loading}: ${title}`} className="grid gap-3">
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-20 w-full" />
      ))}
    </div>
  ) : options.length === 0 ? (
    <Empty>
      <EmptyHeader>
        <EmptyDescription>{empty ?? said.nothing}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  ) : pick ? (
    <div className="grid content-start gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]">{cards}</div>
  ) : multiple ? (
    <CheckboxGroup aria-labelledby={`${id}-title`} value={value} onValueChange={(next) => onValueChange?.(next)} className={look} variant={layout === 'rows' ? 'list' : layout === 'bleed' ? 'bleed' : undefined}>
      {cards}
    </CheckboxGroup>
  ) : (
    <RadioGroup aria-labelledby={`${id}-title`} cards={layout !== 'rows' && layout !== 'bleed'} variant={layout === 'rows' ? 'list' : layout === 'bleed' ? 'bleed' : undefined} value={value?.[0] ?? null} onValueChange={(next) => next !== null && onValueChange?.([String(next)])} className={look}>
      {cards}
    </RadioGroup>
  )
  return (
    <Card size="sm" role="region" aria-labelledby={`${id}-title`} className="min-w-0">
      <CardHeader>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        {description && (
          <CardDescription>
            {phoneDescription ? (
              <>
                <span className="max-md:hidden">{description}</span>
                <span className="md:hidden">{phoneDescription}</span>
              </>
            ) : (
              description
            )}
          </CardDescription>
        )}
        {!atFoot && credit}
      </CardHeader>
      <CardContent>
        {lead && (
          <Badge variant="secondary" size="sm" className="mb-2">
            {lead}
          </Badge>
        )}
        {filters ? (
          <div className="grid gap-6 grid-cols-[12rem_minmax(0,1fr)] max-md:grid-cols-1">
            <Filters filters={filters} label={said.filters(title)} />
            {list}
          </div>
        ) : (
          list
        )}
      </CardContent>
      {(action || footer || atFoot) && (
        <CardFooter>
          <div className="grid w-full gap-3">
            {action?.irreversible && (
              <p className="m-0 flex items-start gap-2 text-sm text-muted-foreground">
                <span className="mt-0.5 flex flex-none text-(--warning)">
                  <Icon name="triangle-alert" size={16} />
                </span>
                <span>{action.irreversible}</span>
              </p>
            )}
            {atFoot && credit}
            {action?.wide ? (
              <>
                {footer && <p className="m-0 text-caption text-muted-foreground">{footer}</p>}
                <Button variant="outline" className="w-full" disabled={action.disabled} data-agent-confirm={action.confirm} onClick={action.onClick}>
                  {action.label}
                </Button>
              </>
            ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {footer && <p className={cn('m-0 flex-[1_1_16rem] text-caption text-muted-foreground', phoneFooter === false && 'max-md:hidden')}>{footer}</p>}
              {action && (
                <Button className="ms-auto" disabled={action.disabled} data-agent-confirm={action.confirm} onClick={action.onClick}>
                  {action.label}
                </Button>
              )}
            </div>
            )}
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export { ChoiceCards }
export type { ChoiceAttribution, ChoiceCardsProps, ChoiceFilter, ChoiceOption }
