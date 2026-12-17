import {
  PopoverArrow as PopoverArrowPrimitive,
  PopoverClose,
  PopoverContent as PopoverContentPrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  Popover,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from '@ui-sdk/react/popover'
import type { ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { buttonClass, type ButtonSize, type ButtonVariant } from '@eve-super-agent/ui/components/button'
import { popoverMotion, popupSurface } from '@eve-super-agent/ui/components/popup'

// The `c-popover…` names stay as hooks: some blocks' stylesheets key on .c-popover.

type Styled<P> = Omit<P, 'className'> & { className?: string }

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function PopoverTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof PopoverTriggerPrimitive>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <PopoverTriggerPrimitive className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}

function PopoverContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 0,
  fields = 'inline',
  ...props
}: Styled<ComponentProps<typeof PopoverContentPrimitive>> & {
  /** How a Field inside is laid out: `inline` puts the label beside its control, `stacked` the label above it, closer. */
  fields?: 'inline' | 'stacked'
}) {
  return (
    <PopoverContentPrimitive
      className={cn(
        'c-popover m-0 grid max-h-(--available-height) w-[min(320px,calc(100vw-2*var(--space-16)))] gap-4 overflow-visible p-6',
        popupSurface,
        popoverMotion,
        // A field inside sits on one row, its label beside its control; a note or an error runs under both.
        '[&_[data-slot=field]]:grid [&_[data-slot=field]]:items-center',
        fields === 'inline'
          ? '[&_[data-slot=field]]:grid-cols-[1fr_1.4fr] [&_[data-slot=field]]:gap-(--space-16)'
          : '[&_[data-slot=field]]:grid-cols-[minmax(0,1fr)] [&_[data-slot=field]]:gap-(--space-8)',
        '[&_:is([data-slot=field-description],[data-slot=field-error])]:col-span-full',
        className,
      )}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      {...props}
    />
  )
}

function PopoverArrow({
  className,
  ...props
}: Styled<ComponentProps<typeof PopoverArrowPrimitive>>) {
  return (
    <PopoverArrowPrimitive
      className={cn(
        'size-3 rotate-45 border border-halo bg-popover',
        'data-[side=bottom]:-top-[7px] data-[side=bottom]:border-r-0 data-[side=bottom]:border-b-0',
        'data-[side=top]:-bottom-[7px] data-[side=top]:border-t-0 data-[side=top]:border-l-0',
        'data-[side=left]:-right-[7px] data-[side=left]:border-b-0 data-[side=left]:border-l-0',
        'data-[side=right]:-left-[7px] data-[side=right]:border-t-0 data-[side=right]:border-r-0',
        className,
      )}
      {...props}
    />
  )
}

function PopoverHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="popover-header" className={cn('mb-2 grid gap-2', className)} {...props} />
}

function PopoverTitle({
  className,
  ...props
}: Styled<ComponentProps<typeof PopoverTitlePrimitive>>) {
  return (
    <PopoverTitlePrimitive
      className={cn('caption', className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: Styled<ComponentProps<typeof PopoverDescriptionPrimitive>>) {
  return (
    <PopoverDescriptionPrimitive
      className={cn('text-sm leading-body text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverArrow,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
