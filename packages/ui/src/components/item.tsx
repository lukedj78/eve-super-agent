'use client'

import { createContext, use, type ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { enterItem } from '@eve-super-agent/ui/components/enter'
import { renderAs, type RenderProp } from '@eve-super-agent/ui/lib/render'

/** `bare`: no padding and no fill under the pointer, for a row that is one cell of a table (a person who opens). */
type ItemVariant = 'default' | 'outline' | 'muted' | 'bare'
type ItemTone = 'danger' | 'warning' | 'success' | 'info'
/** `row`: 10px × 16px, a 58px row of two lines (People's R8); `2xs`: 4px × 12px, a short fact in a column of them (R9). */
type ItemSize = 'default' | 'sm' | 'row' | 'xs' | '2xs'
type ItemMediaVariant = 'default' | 'icon' | 'image' | 'avatar'

// Items in a group are the list's items; a lone item is just a row.
const InGroup = createContext(false)

/**
 * Rows of items, announced as a list. `bleed`: the list of People's cards, whose rows run to the edges of a
 * `Card size="sm"` (out of its 20px padding, each row taking it back, its rules edge to edge) with a 12px detail line.
 * `detail="small"`: the rows' descriptions in small text (12px on a 16px line) right under their titles, without the
 * bleed (a list of rules whose card sets its own edges, People's R8, R12, R19).
 */
function ItemGroup({ bleed, detail, className, ...props }: ComponentProps<'div'> & { bleed?: boolean; detail?: 'small' }) {
  return (
    <InGroup value>
      <div
        role="list"
        data-slot="item-group"
        data-bleed={bleed ? '' : undefined}
        data-detail={detail}
        className={cn(
          'c-item-group relative flex flex-col',
          'data-bleed:-mx-5 data-bleed:[&>[data-slot=item]]:px-5 data-bleed:[&>[data-slot=item]]:rounded-none data-bleed:before:rounded-none',
          'data-bleed:[&>[data-slot=item]_[data-slot=item-description]]:text-caption data-bleed:[&>[data-slot=item]_[data-slot=item-description]]:leading-4',
          'data-[detail=small]:[&>[data-slot=item]_[data-slot=item-description]]:text-caption data-[detail=small]:[&>[data-slot=item]_[data-slot=item-description]]:leading-4 data-[detail=small]:[&>[data-slot=item]>[data-slot=item-content]]:gap-0.5',
          // Outlined rows are cards: they keep a gap, so two borders never meet in one thick line.
          'has-[>[data-slot=item][data-variant=outline]]:gap-2',
          // After Keyframery's: one fill glides under the link or button the pointer is on (300ms on the glide curve),
          // appearing where it lands and fading where it is when the pointer leaves (150ms). The rules either side of
          // that row fade out (200ms). Where anchors aren't supported, the row fills itself.
          "[anchor-scope:--kit-row] before:pointer-events-none before:absolute before:z-0 before:rounded-[var(--radius-sm)] before:bg-accent before:opacity-0 before:content-['']",
          'before:[position-anchor:--kit-row] before:top-[anchor(top)] before:right-[anchor(right)] before:bottom-[anchor(bottom)] before:left-[anchor(left)]',
          'before:[transition:top_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,right_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,bottom_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,left_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,opacity_calc(150ms*var(--motion-speed))_var(--ease-out)]',
          'has-[>[data-slot=item]:is(a,button):hover]:before:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide),opacity_calc(150ms*var(--motion-speed))_var(--ease-out)]',
          'supports-[anchor-name:--kit-row]:has-[>[data-slot=item]:is(a,button):hover]:before:opacity-100 motion-reduce:before:transition-none!',
          '[&>[data-slot=item]:is(a,button):hover+[data-slot=item-separator]]:opacity-0 [&>[data-slot=item-separator]:has(+[data-slot=item]:is(a,button):hover)]:opacity-0',
          className,
        )}
        {...props}
      />
    </InGroup>
  )
}

function ItemSeparator({ className, ...props }: ComponentProps<'hr'>) {
  // Visual only: a list announces its items, not the rules between them.
  return (
    <hr
      aria-hidden="true"
      data-slot="item-separator"
      className={cn(
        'm-0 border-0 border-t border-t-border-muted transition-opacity duration-[calc(200ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

/** A row with media, a title, a description and actions. `render` makes it a link. */
function Item({
  variant = 'default',
  size = 'default',
  tone,
  nowrap = false,
  tight = false,
  render,
  className,
  ...props
}: ComponentProps<'div'> & {
  variant?: ItemVariant
  size?: ItemSize
  /**
   * A level the row stands for (a risk, a state): the tone's soft tint fills it. Say the level in the row too (a
   * Badge, a word): the tint is never the only cue, and there is no coloured edge.
   */
  tone?: ItemTone
  /** The actions keep beside the words however narrow the row, the words wrapping instead (a download in a list). */
  nowrap?: boolean
  /** Its lines 6px apart instead of the size's gap: a decision's title, badge and byline (People's inbox). */
  tight?: boolean
  render?: RenderProp
}) {
  const inGroup = use(InGroup)
  return renderAs('div', render, {
    role: inGroup ? 'listitem' : undefined,
    'data-slot': 'item',
    'data-variant': variant,
    'data-size': size,
    'data-tone': tone,
    'data-nowrap': nowrap ? '' : undefined,
    'data-tight': tight ? '' : undefined,
    // The Item row. Not .c-item: that's the shared menu and list row in globals.css.
    className: cn(
      'c-item-row box-border flex flex-wrap items-center gap-(--space-16) p-(--space-16) border border-transparent rounded-[var(--radius-sm)] text-foreground text-sm no-underline outline-none',
      '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(90ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
      'data-[size=sm]:gap-3 data-[size=sm]:p-[12px_var(--space-16)] data-[size=row]:gap-3 data-[size=row]:p-[10px_var(--space-16)] data-[size=xs]:gap-(--space-8) data-[size=xs]:p-[6px_12px] data-[size=2xs]:gap-(--space-8) data-[size=2xs]:p-[4px_12px]',
      'data-[variant=outline]:border-halo data-[variant=muted]:bg-accent data-nowrap:flex-nowrap data-tight:gap-y-1.5',
      'data-[variant=bare]:p-0 data-[variant=bare]:flex-nowrap data-[variant=bare]:[&:is(a,button)]:hover:bg-transparent data-[variant=bare]:[&:is(a,button)]:hover:[&_.font-label]:underline data-[variant=bare]:[&:is(a,button)]:hover:[&_.font-label]:underline-offset-[0.2em]',
      'data-[tone=danger]:bg-(--destructive-soft) data-[tone=warning]:bg-(--warning-soft) data-[tone=success]:bg-(--success-soft) data-[tone=info]:bg-(--info-soft)',
      // On the danger tint, or on the grey of a muted row, a destructive badge's tint is darker than on white: its words
      // take a quarter of the text colour, so they keep 4.5:1 (the other tones' badges already do).
      'data-[tone=danger]:[&_[data-slot=badge][data-variant=destructive]]:text-[color-mix(in_srgb,var(--destructive)_75%,var(--foreground))] data-[variant=muted]:[&_[data-slot=badge][data-variant=destructive]]:text-[color-mix(in_srgb,var(--destructive)_75%,var(--foreground))]',
      // On a tone's tint the grey lines are a step darker, as on the current page's pill, so they keep 4.5:1.
      'data-tone:[&_[data-slot=item-description]]:text-[color-mix(in_srgb,var(--muted-foreground)_85%,var(--foreground))] data-tone:[&_.text-muted-foreground]:text-[color-mix(in_srgb,var(--muted-foreground)_85%,var(--foreground))]',
      // As a link or a button, it reads as one control.
      '[&:is(a,button)]:cursor-pointer [&:is(a,button)]:hover:bg-accent [&:is(a,button)]:active:scale-[0.985]',
      // The row of the page you are on (aria-current="page"): the sidebar's grey pill, the text colour at 8%, on hover too.
      'aria-[current=page]:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] aria-[current=page]:[&:is(a,button)]:hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]',
      // On the pill the grey line is a step darker (muted-foreground with 15% of the text colour), so it keeps 4.5:1.
      'aria-[current=page]:[&_[data-slot=item-description]]:text-[color-mix(in_srgb,var(--muted-foreground)_85%,var(--foreground))]',
      // In a group the group's fill glides under it instead (it is the anchor), and the row sits above that fill.
      'in-[.c-item-group]:relative in-[.c-item-group]:z-1 in-[.c-item-group]:[&:is(a,button)]:hover:[anchor-name:--kit-row] supports-[anchor-name:--kit-row]:in-[.c-item-group]:[&:is(a,button)]:not-data-[variant=muted]:hover:bg-transparent',
      // After Keyframery's: its trailing chevron steps 2px on (320ms on the glide curve).
      '[&:is(a,button)>svg:last-child]:[transition:translate_calc(320ms*var(--motion-speed))_var(--ease-glide)] [&:is(a,button)>[data-slot=item-actions]>svg:last-child]:[transition:translate_calc(320ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:[&_svg]:transition-none!',
      '[&:is(a,button):hover>svg:last-child]:[translate:2px_0] [&:is(a,button):hover>[data-slot=item-actions]>svg:last-child]:[translate:2px_0] rtl:[&:is(a,button):hover>svg:last-child]:[translate:-2px_0] rtl:[&:is(a,button):hover>[data-slot=item-actions]>svg:last-child]:[translate:-2px_0]',
      'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-(color:--ring) focus-visible:outline-offset-2',
      enterItem,
      className,
    ),
    ...props,
  })
}

/**
 * An icon, image or avatar; decorative, so it's hidden from screen readers when it's an icon. `tone` colours an icon
 * by status (a check for what is safe, a warning for what is not); the row's words still say it.
 */
function ItemMedia({
  variant = 'default',
  tone,
  className,
  ...props
}: ComponentProps<'div'> & { variant?: ItemMediaVariant; tone?: 'success' | 'warning' | 'danger' | 'info' }) {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      data-tone={tone}
      aria-hidden={variant === 'icon' ? true : undefined}
      className={cn(
        'flex flex-none items-center justify-center gap-(--space-8) self-start [&_svg]:size-4 [&_svg]:[--icon-size:16px]',
        'data-[variant=icon]:size-8 data-[variant=icon]:border data-[variant=icon]:border-border-muted data-[variant=icon]:rounded-[var(--radius-sm)] data-[variant=icon]:bg-accent',
        'data-[variant=image]:size-10 data-[variant=image]:overflow-hidden data-[variant=image]:rounded-[var(--radius-sm)] data-[variant=image]:[&_img]:size-full data-[variant=image]:[&_img]:object-cover',
        'data-[variant=avatar]:size-10 data-[variant=avatar]:overflow-hidden data-[variant=avatar]:rounded-pill',
        '[.c-item-row:has(.c-item-description)>&]:[transform:translateY(2px)]',
        'data-[tone=success]:text-(--success) data-[tone=warning]:text-(--warning) data-[tone=danger]:text-destructive data-[tone=info]:text-(--info)',
        className,
      )}
      {...props}
    />
  )
}

/** One of the row's parts, drawn by the part's own function below. */
function piece(name: string, classes: string, { className, ...props }: ComponentProps<'div'>) {
  return <div data-slot={`item-${name}`} className={cn(`c-item-${name}`, classes, className)} {...props} />
}

// Below about 12rem of room the actions move to their own line (the row wraps), not the text into a sliver.
function ItemContent(props: ComponentProps<'div'>) {
  return piece('content', 'flex flex-[1_1_12rem] flex-col gap-1 min-w-0', props)
}
/** `size="sm"`: a short fact in small regular text on a 16px line, as a column of them reads (People's R9). */
function ItemTitle({ size = 'default', ...props }: ComponentProps<'div'> & { size?: 'default' | 'sm' }) {
  return piece('title', size === 'sm' ? 'flex items-center gap-(--space-8) font-regular text-caption leading-4' : 'flex items-center gap-(--space-8) font-label leading-label', props)
}
function ItemActions(props: ComponentProps<'div'>) {
  return piece('actions', 'flex items-center gap-(--space-8)', props)
}
function ItemHeader(props: ComponentProps<'div'>) {
  return piece('header', 'flex basis-full items-center justify-between gap-(--space-8)', props)
}
function ItemFooter(props: ComponentProps<'div'>) {
  return piece('footer', 'flex basis-full items-center justify-between gap-(--space-8)', props)
}

function ItemDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="item-description" className={cn(
        // Three lines before it stops: room for a design with large type, still a row and not a paragraph.
        'c-item-description m-0 line-clamp-3 text-muted-foreground leading-body',
        className,
      )} {...props} />
}

export {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
}
export type { ItemMediaVariant, ItemSize, ItemTone, ItemVariant }
