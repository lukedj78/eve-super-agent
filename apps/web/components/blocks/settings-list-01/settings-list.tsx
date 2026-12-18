'use client'

import { Fragment, useId, type ReactNode } from 'react'
import {
  AgentAttribution,
  AgentAttributionAuthor,
  AgentAttributionConfidence,
  AgentAttributionVerified,
} from '@eve-super-agent/ui/components/agent-attribution'
import { Badge } from '@eve-super-agent/ui/components/badge'
import { Button } from '@eve-super-agent/ui/components/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Icon, type IconName } from '@eve-super-agent/ui/components/icon'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@eve-super-agent/ui/components/input-group'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from '@eve-super-agent/ui/components/item'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@eve-super-agent/ui/components/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@eve-super-agent/ui/components/select'
import { Skeleton } from '@eve-super-agent/ui/components/skeleton'
import { Switch } from '@eve-super-agent/ui/components/switch'
import { TimeInput } from '@eve-super-agent/ui/components/time-input'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { useBlockLang } from '../_shared/block-lang'

/** `tone`: the choice reads as a badge of its tone, in the list and in the field (a field's visibility: Hidden, Visible). */
type Option = { value: string; label: string; tone?: BadgeTone }
type BadgeTone = 'neutral' | 'info' | 'violet' | 'success' | 'warning' | 'danger'
const badgeVariant = { neutral: 'secondary', info: 'info', violet: 'violet', success: 'success', warning: 'warning', danger: 'destructive' } as const

/** The one control a rule has: a closed list of six (block-patterns.md, settings-list-01). */
type SettingControl =
  /** `confirm` is the sentence the person approves when an agent turns it on (or off): what it would change. */
  | { type: 'switch'; checked: boolean; onChange: (checked: boolean) => void; confirm?: string }
  | { type: 'segmented'; value: string; options: Option[]; onChange: (value: string) => void }
  /** `wide`: a value with its currency ("46,48 €") before the unit, 176px. */
  /** `email` or `url`: an address (an inbox, a web address), as wide as the row with the row's `stack`. */
  | { type: 'input'; value: string; unit?: string; onChange: (value: string) => void; inputMode?: 'numeric' | 'decimal' | 'email' | 'url'; wide?: boolean; placeholder?: string }
  /** `wide`: a long choice ("After 24 hours tell the owner"), 400px on a computer. */
  /** `confirm`: what the person approves when an agent changes it (how far assistants may go). */
  | { type: 'select'; value: string; options: Option[]; onChange: (value: string) => void; wide?: boolean; confirm?: string }
  /**
   * A value the row shows and nobody changes here. With a `unit` it reads as a field that can't be typed in ("13.33 |
   * hours a month", "24/12 – 6/1"), as the artboards draw a figure; without, as a badge ("Fixed", "Not provided"),
   * `icon` before its words (a lock: fixed by law).
   */
  | { type: 'fixed'; label: string; unit?: string; field?: boolean; tone?: BadgeTone; icon?: IconName }
  /** The rule lives on another page: a way there. */
  | { type: 'link'; label: string; onClick: () => void }
  /** What reaches whom, read only: a badge each ("App", "Email"). */
  | { type: 'tags'; labels: string[] }
  /**
   * A stretch of the day, from–to, each end its own field (`fromLabel`, `toLabel` name them), and the days it covers
   * whole: quiet hours.
   */
  | {
      type: 'time-range'
      from: string
      to: string
      fromLabel: string
      toLabel: string
      onChange: (from: string, to: string) => void
      days?: { label: string; value: string; options: Option[]; onChange: (value: string) => void }
    }

/**
 * `value`: a column between the words and the control (who gets a notice), under the words on a phone. `stack`: the
 * control goes under the words, as wide as the row (a choice in a narrow card).
 */
/** `name`: the control's whole name, when its label alone reads like another control's on the page ("Hotel · Expense policy"). */
type SettingRow = { id: string; label: string; description?: ReactNode; control: SettingControl; value?: ReactNode; stack?: boolean; name?: string }
type SettingGroup = { id: string; title: string; rows: SettingRow[] }
type SettingsAttribution = { agent: string; initials: string; confidence?: number; verified?: boolean }

type SettingsListProps = {
  title: string
  description?: ReactNode
  /** One control at the top right, like "History" or "PDF for the staff". */
  action?: ReactNode
  /** "Prepared by": the agent that filled the rules in, said under the title, or at the foot (`at: 'footer'`). */
  attribution?: SettingsAttribution & { at?: 'header' | 'footer' }
  /** The rows, or rows in groups with a heading each. Undefined while they load. */
  rows?: SettingRow[]
  groups?: SettingGroup[]
  /**
   * `now`: each control holds as soon as it moves (the default). `save`: the changes wait for the Save button, which
   * is on only while something changed; `saved` says the last save went through.
   */
  apply?: 'now' | 'save'
  save?: { label: string; dirty: boolean; onSave: () => void; onReset?: () => void; saved?: boolean }
  /** A note at the foot: when the rules hold from, who decides them. */
  footer?: ReactNode
  loadingRows?: number
  /** A head over the rows' columns on a computer: the words', the `value`'s and the control's ("Notice", "Who gets it", "Channel"). */
  columns?: { label: string; value?: string; control: string }
  /** `phone`: on a phone every control goes under its words, as wide as the row (a long form of rules). */
  stack?: 'phone'
  /** Under the rows, inside the card: what the rules lead to (the methods a second factor takes, how many have it on). */
  after?: ReactNode
  /**
   * How tall a row is. `default`: the Item's own (12px of padding, the description in body text). `compact`: the
   * description in small text (12px on a 16px line) right under the title, as People's boards draw a rule (R12, R19:
   * 62px rows). `tight`: the same on 10px of padding (R8's field permissions: 58px rows).
   */
  density?: 'default' | 'compact' | 'tight'
  /**
   * `fields`: each row a field, its name over its control as wide as the column and its line under it, two to a row
   * (A6's amount thresholds); `rows` (the default) the words at the start and the control at the end.
   */
  layout?: 'rows' | 'fields'
  /** The card's one setting written as a sentence with its controls inside it (A6: "On · After [3] equal approvals…"). */
  sentence?: ReactNode
}

const words = {
  en: { loading: 'Loading', preparedBy: 'Prepared by', confidence: (agent: string) => `${agent}’s confidence`, verified: 'Verified', reset: 'Undo the changes', saved: 'Saved', unsaved: 'Changes not saved yet' },
  it: { loading: 'Caricamento', preparedBy: 'Preparato da', confidence: (agent: string) => `Affidabilità di ${agent}`, verified: 'Verificato', reset: 'Annulla le modifiche', saved: 'Salvato', unsaved: 'Modifiche non ancora salvate' },
}

/** `wide`: under the words, as wide as the row (always, or on a phone only). */
function Control({ control, label, wide }: { control: SettingControl; label: string; wide?: 'always' | 'phone' }) {
  const across = wide === 'always' ? 'w-full' : wide === 'phone' ? 'max-md:w-full' : undefined
  switch (control.type) {
    case 'switch':
      return <Switch aria-label={label} checked={control.checked} data-agent-confirm={control.confirm} onCheckedChange={(checked) => control.onChange(checked)} />
    case 'segmented':
      return (
        <SegmentedControl aria-label={label} size="sm" value={control.value} onValueChange={(next) => next && control.onChange(next)}>
          <SegmentedControlIndicator />
          {control.options.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              {option.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      )
    case 'input':
      return (
        <InputGroup className={cn(control.wide ? 'w-44' : 'w-36', across)}>
          <InputGroupInput aria-label={label} inputMode={control.inputMode ?? 'numeric'} placeholder={control.placeholder} value={control.value} onValueChange={(next) => control.onChange(next)} />
          {control.unit && (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{control.unit}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      )
    case 'select': {
      // Choices with a tone read as badges, the field narrower (150px, as the artboard R8 draws a field's visibility).
      const toned = control.options.some((option) => option.tone)
      const chosen = control.options.find((option) => option.value === control.value)
      return (
        <Select items={control.options} value={control.value} onValueChange={(next) => next && control.onChange(String(next))}>
          <SelectTrigger
            aria-label={label}
            data-agent-confirm={control.confirm}
            size={toned ? 'sm' : undefined}
            className={toned ? 'w-38' : cn(control.wide ? 'w-100' : 'w-60', 'min-w-0 max-md:w-full', wide === 'always' && 'w-full')}
          >
            {toned && chosen ? <Badge variant={badgeVariant[chosen.tone ?? 'neutral']}>{chosen.label}</Badge> : <SelectValue />}
          </SelectTrigger>
          <SelectContent>
            {control.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.tone ? <Badge variant={badgeVariant[option.tone]}>{option.label}</Badge> : option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }
    case 'fixed':
      if (control.unit !== undefined || control.field)
        return (
          <InputGroup className={cn(control.unit ? 'w-44' : 'w-56', across)}>
            <InputGroupInput aria-label={label} readOnly value={control.label} />
            {control.unit && (
              <InputGroupAddon align="inline-end">
                <InputGroupText>{control.unit}</InputGroupText>
              </InputGroupAddon>
            )}
          </InputGroup>
        )
      return (
        <Badge variant={badgeVariant[control.tone ?? 'neutral']}>
          {control.icon && <Icon name={control.icon} />}
          {control.label}
        </Badge>
      )
    case 'link':
      return (
        <Button size="sm" variant="link" aria-label={`${control.label}: ${label}`} onClick={control.onClick}>
          {control.label}
        </Button>
      )
    case 'tags':
      return (
        <span className="flex flex-wrap justify-end gap-1.5 max-md:justify-start">
          {control.labels.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </span>
      )
    case 'time-range':
      return (
        <span className="flex flex-wrap items-center gap-2.5 max-md:grid max-md:w-full max-md:grid-cols-[1fr_auto_1fr]">
          <TimeInput aria-label={control.fromLabel} hourCycle={24} value={control.from} onValueChange={(next) => next && control.onChange(String(next), control.to)} className="w-24 max-md:w-full" />
          <span className="inline-flex text-muted-foreground">
            <Icon name="arrow-right" />
          </span>
          <TimeInput aria-label={control.toLabel} hourCycle={24} value={control.to} onValueChange={(next) => next && control.onChange(control.from, String(next))} className="w-24 max-md:w-full" />
          {control.days && (
            <Select items={control.days.options} value={control.days.value} onValueChange={(next) => next && control.days?.onChange(String(next))}>
              <SelectTrigger aria-label={control.days.label} className="w-50 min-w-0 max-md:col-span-full max-md:w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {control.days.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </span>
      )
  }
}

function Row({ row, stack, density = 'default' }: { row: SettingRow; stack?: 'phone'; density?: SettingsListProps['density'] }) {
  // A select, a segmented control or a range is wide: on a phone it goes under the words, as the artboards draw it;
  // a row marked `stack` puts it there always, a list marked `stack` every row's on a phone.
  const type = row.control.type
  const wide = row.stack ? 'always' : stack === 'phone' && type !== 'switch' && type !== 'link' ? 'phone' : type === 'select' || type === 'segmented' || type === 'time-range' ? 'phone' : undefined
  return (
    <Item size={density === 'tight' ? 'row' : 'sm'} className={wide === 'always' ? 'flex-wrap' : wide ? 'max-md:flex-wrap' : undefined}>
      <ItemContent>
        <ItemTitle>{row.label}</ItemTitle>
        {row.description && <ItemDescription>{row.description}</ItemDescription>}
        {row.value !== undefined && <span className="text-sm md:hidden">{row.value}</span>}
      </ItemContent>
      {row.value !== undefined && <span className="w-85 flex-none text-sm max-md:hidden">{row.value}</span>}
      <ItemActions className={cn(wide === 'always' ? 'w-full' : wide ? 'ms-auto max-md:ms-0 max-md:w-full' : 'ms-auto', type === 'tags' && 'w-50 justify-end max-md:w-auto')}>
        <Control control={row.control} label={row.name ?? row.label} wide={wide} />
      </ItemActions>
    </Item>
  )
}

function LoadingRows({ rows, label }: { rows: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="grid">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-3 border-b border-border-muted py-3 last:border-b-0">
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-11 flex-none" />
        </div>
      ))}
    </div>
  )
}

/**
 * Rules and preferences, one a row with its control: a switch, a segmented choice, a number with its unit, a list, a
 * fixed value or a way to the page that holds it. The rows hold as soon as they move, or wait for Save. The domain
 * comes as rows: a leave policy, the payroll's automations, how payslips reach people are all this card.
 */
function SettingsList({ title, description, action, attribution, rows, groups, apply = 'now', save, footer, loadingRows = 4, columns, stack, after, density, layout = 'rows', sentence }: SettingsListProps) {
  const lang = useBlockLang()
  const said = words[lang]
  const titleId = useId()
  const sections = groups ?? (rows ? [{ id: 'all', title: '', rows }] : undefined)
  const saving = apply === 'save' && save
  const atFoot = attribution?.at === 'footer'
  const credit = attribution && (
    <AgentAttribution className={atFoot ? undefined : 'col-span-full mt-1'}>
      {!atFoot && <span className="text-caption text-muted-foreground">{said.preparedBy}</span>}
      <AgentAttributionAuthor initials={attribution.initials}>{attribution.agent}</AgentAttributionAuthor>
      {attribution.confidence !== undefined && <AgentAttributionConfidence value={attribution.confidence} label={said.confidence(attribution.agent)} />}
      {attribution.verified && <AgentAttributionVerified verified>{said.verified}</AgentAttributionVerified>}
    </AgentAttribution>
  )
  return (
    <Card size="sm" role="region" aria-labelledby={titleId} className="min-w-0">
      <CardHeader>
        <CardTitle id={titleId}>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {!atFoot && credit}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>
        {sentence ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">{sentence}</div>
        ) : !sections ? (
          <LoadingRows rows={loadingRows} label={`${said.loading}: ${title}`} />
        ) : layout === 'fields' ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 max-md:grid-cols-1">
            {sections
              .flatMap((section) => section.rows)
              .map((row) => (
                <div key={row.id} className="grid min-w-0 content-start gap-1.5">
                  <span aria-hidden="true" className="text-sm font-label">
                    {row.label}
                  </span>
                  <Control control={row.control} label={row.name ?? row.label} wide="always" />
                  {row.description && <p className="m-0 text-sm text-muted-foreground">{row.description}</p>}
                </div>
              ))}
          </div>
        ) : (
          // The rows reach the card's edges, as the artboards draw them: the words line up with the title.
          <div className="-mx-(--space-16) grid gap-3">
            {columns && (
              // The columns' names, for the eye only: each row says its own.
              <div aria-hidden="true" className="flex items-center gap-4 border-b border-border-muted px-(--space-16) pb-2 text-caption text-muted-foreground max-md:hidden">
                <span className="flex-1">{columns.label}</span>
                {columns.value && <span className="w-85 flex-none">{columns.value}</span>}
                <span className="w-50 flex-none text-end">{columns.control}</span>
              </div>
            )}
            {sections.map((section) => (
              <section key={section.id} aria-label={section.title || undefined} className="grid gap-1">
                {section.title && <h3 className="eyebrow m-0">{section.title}</h3>}
                <ItemGroup detail={density === 'compact' || density === 'tight' ? 'small' : undefined}>
                  {section.rows.map((row, index) => (
                    <Fragment key={row.id}>
                      {index > 0 && <ItemSeparator />}
                      <Row row={row} stack={stack} density={density} />
                    </Fragment>
                  ))}
                </ItemGroup>
              </section>
            ))}
          </div>
        )}
        {sections && after && <div className="grid gap-3 pt-3">{after}</div>}
      </CardContent>
      {(footer || saving || atFoot) && (
        <CardFooter>
          <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
            {atFoot && credit}
            {footer && <p className="m-0 flex-[1_1_16rem] text-caption text-muted-foreground">{footer}</p>}
            {saving && (
              <span className="ms-auto flex flex-wrap items-center gap-2">
                <span role="status" className="text-caption text-muted-foreground">
                  {save.dirty ? said.unsaved : save.saved ? said.saved : ''}
                </span>
                {save.onReset && save.dirty && (
                  <Button size="sm" variant="ghost" onClick={save.onReset}>
                    {said.reset}
                  </Button>
                )}
                <Button size="sm" disabled={!save.dirty} onClick={save.onSave}>
                  {save.label}
                </Button>
              </span>
            )}
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export { SettingsList }
export type { SettingControl, SettingGroup, SettingRow, SettingsAttribution, SettingsListProps }
