import {
  Toggle as TogglePrimitive,
  ToggleIcon as ToggleIconPrimitive,
} from '@ui-sdk/react/toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'

// Tailwind trial (21/11). The `c-toggle…` names carry no style: they stay as hooks the blocks and the
// site still target (blog, gallery, stays, the Create page).

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

type ToggleVariant = 'default' | 'outline' | 'chip' | 'solid' | 'tag' | 'tile' | 'swatch'
type ToggleSize = 'sm' | 'default' | 'lg' | 'icon'

type ToggleProps = WithClassName<ComponentProps<typeof TogglePrimitive>> & {
  variant?: ToggleVariant
  size?: ToggleSize
}

// After Keyframery's toggle. Off, it is a label or an icon with no edge; on, its surface is sunken (a ::before
// under the label, --toggle-fill with an inner shade, --toggle-shadow) and pops in from 0.7 on the pop
// curve, shrinking away quickly when it turns off. In a segmented ToggleGroup the same surface is a raised
// key instead: the group sets the two variables. A page that draws its own pressed look sets them too. The inner
// edge is --border-muted, so the sunken surface still shows where a design's track is transparent (Charlie).
const toggleStyles = cva(
  [
    'c-toggle relative isolate m-0 inline-flex min-h-(--toggle-size) cursor-pointer items-center justify-center gap-2 px-5 py-0 [--toggle-size:var(--control-height)]',
    'rounded-pill border border-transparent bg-transparent text-muted-foreground [font-family:inherit] [font-style:inherit] text-sm font-control leading-label tracking-[0] whitespace-nowrap',
    '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
    // A press gives (a little deeper than a button's) and springs back.
    'not-data-disabled:active:scale-[0.94]',
    'not-data-disabled:not-data-pressed:hover:bg-accent not-data-disabled:hover:text-foreground data-pressed:text-foreground',
    "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:content-['']",
    'before:bg-(--toggle-fill,var(--track)) before:[box-shadow:var(--toggle-shadow,inset_0_1px_2px_light-dark(color-mix(in_srgb,var(--foreground)_13%,transparent),var(--overlay)),inset_0_0_0_1px_var(--border-muted))]',
    'before:scale-[0.7] before:opacity-0 before:[transition:scale_calc(160ms*var(--motion-speed))_var(--ease-out),opacity_calc(120ms*var(--motion-speed))_var(--ease-out)]',
    'data-pressed:before:scale-100 data-pressed:before:opacity-100 data-pressed:before:[transition:scale_calc(420ms*var(--motion-speed))_var(--ease-bounce),opacity_calc(120ms*var(--motion-speed))_var(--ease-out)] motion-reduce:before:transition-none',
    // An icon inside takes 16px unless it says otherwise, like shadcn's size-4.
    '[&>svg:not([width])]:size-4! [&>svg:not([width])]:flex-none',
    'data-disabled:cursor-not-allowed data-disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        default: '',
        outline: 'border-border not-data-disabled:hover:border-muted-foreground',
        // A chip: a 40px pill on the page's own fill with a quiet edge, in body type (its weight, leading and
        // tracking). Pressed, it takes the brand edge, the soft selection fill and a label's weight, with no sunken
        // surface; the pointer over a pressed chip changes nothing.
        chip: [
          'px-3.5 [--toggle-size:40px] border-border-muted bg-background text-foreground font-regular leading-body tracking-[inherit] before:hidden',
          'data-pressed:border-(--brand) data-pressed:bg-selected data-pressed:text-selected-foreground data-pressed:font-label',
          'data-pressed:not-data-disabled:hover:text-selected-foreground',
        ],
        // A filter chip that fills solid when on (a gallery's places, a shop's sizes): the chip's size and quiet edge, and
        // pressed it takes --checked as fill, edge and ink, with no sunken surface and no change under the pointer.
        solid: [
          '[--toggle-size:36px] border-border-muted px-3.5 py-0 font-regular text-foreground not-data-disabled:hover:border-border-muted',
          'data-pressed:border-(--checked) data-pressed:bg-(--checked) data-pressed:text-(--checked-foreground)',
          'data-pressed:not-data-disabled:hover:border-(--checked) data-pressed:not-data-disabled:hover:bg-(--checked) data-pressed:not-data-disabled:hover:text-(--checked-foreground)',
          '[--toggle-fill:var(--checked)] [--toggle-shadow:none]',
        ],
        // A tag among a few kinds (board R2v's type of change): a 28px tag on the card's tint in a caption a step up;
        // pressed, it fills with the main button's colours, with no sunken surface.
        tag: [
          'px-2.5 [--toggle-size:28px] rounded-sm bg-accent text-foreground text-[length:calc(var(--text-caption)+1px)] before:hidden',
          'data-pressed:bg-(--primary) data-pressed:text-(--primary-foreground) data-pressed:not-data-disabled:hover:text-(--primary-foreground)',
        ],
        // A tile: the outline's edge on a card-cornered box that stacks its content (a letter over its name). Give it a
        // height; the corner is the design's surface radius, as a pill would cut a word.
        tile: 'flex-col gap-1 rounded-surface border-border px-2 not-data-disabled:hover:border-muted-foreground',
        // A swatch: a round 36px button holding a colour dot; on, it wears a ring set off from the page. A swatch on a
        // popup names that surface in --swatch-surface so the gap reads as the popup's own colour.
        swatch: 'size-9 min-w-0 rounded-full p-0 data-pressed:ring-2 data-pressed:ring-foreground data-pressed:ring-offset-2 data-pressed:[--tw-ring-offset-color:var(--swatch-surface,var(--background))]',
      },
      size: {
        sm: 'px-3.5 [--toggle-size:32px]',
        default: '',
        lg: 'px-7 [--toggle-size:48px]',
        icon: 'w-(--toggle-size) p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/** shadcn's `toggleVariants`: the classes, merged so a later class wins (takes `class` or `className`, as a cva does). */
function toggleVariants({ class: extra, className, ...options }: VariantProps<typeof toggleStyles> & { class?: string; className?: string } = {}) {
  return cn(toggleStyles(options), extra, className)
}

function toggleClass({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ToggleVariant
  size?: ToggleSize
  className?: string
} = {}) {
  return cn(toggleStyles({ variant, size }), className)
}

function Toggle({ variant, size, className, ...props }: ToggleProps) {
  return (
    <TogglePrimitive
      className={toggleClass({ variant, size, className })}
      {...props}
    />
  )
}

function ToggleIcon({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ToggleIconPrimitive>>) {
  return (
    <ToggleIconPrimitive
      className={cn(
        'inline-grid place-items-center transition-colors duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none [&_svg]:size-4!',
        // As its toggle turns on, the icon springs up from 0.7 (after Keyframery's ToggleIcon).
        'in-data-pressed:animate-[kit-icon-pop_calc(420ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  )
}

export { Toggle, ToggleIcon, toggleClass, toggleVariants }
export type { ToggleProps, ToggleSize, ToggleVariant }
