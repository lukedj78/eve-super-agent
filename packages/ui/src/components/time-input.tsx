import { TimeInput as TimeInputPrimitive } from '@ui-sdk/react/time-input'
import type { ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { fieldGroupFocus } from '@eve-super-agent/ui/components/control'

type Styled<P> = P extends unknown
  ? Omit<P, 'className'> & { className?: string }
  : never

function TimeInput({
  className,
  ...props
}: Styled<ComponentProps<typeof TimeInputPrimitive>>) {
  return (
    <TimeInputPrimitive
      className={cn(
        'relative isolate inline-flex min-h-(--control-height) cursor-text items-center px-5 py-(--space-8) border border-border rounded-[var(--radius-input)] text-foreground text-body tabular-nums',
        'not-data-disabled:not-data-invalid:not-in-[[data-slot=field][data-invalid]]:not-has-[input:focus-visible]:hover:border-muted-foreground not-data-invalid:not-in-[[data-slot=field][data-invalid]]:has-[input:focus-visible]:border-(--brand)',
        'not-data-disabled:data-invalid:border-(--destructive) not-data-disabled:in-[[data-slot=field][data-invalid]]:border-(--destructive) data-disabled:cursor-not-allowed data-disabled:opacity-40',
        fieldGroupFocus,
        // The segments, which ui-sdk renders: focus selects a segment's text, so the page's selection colours
        // (dark on dark in Paper) would hide it, and the segment's own focus colours show through.
        '**:data-[slot=time-input-segment]:w-[2.3ch] **:data-[slot=time-input-segment]:px-px **:data-[slot=time-input-segment]:py-0 **:data-[slot=time-input-segment]:border-0 **:data-[slot=time-input-segment]:rounded-[calc(var(--radius-sm)*2/3)] **:data-[slot=time-input-segment]:bg-transparent **:data-[slot=time-input-segment]:text-inherit **:data-[slot=time-input-segment]:[font:inherit] **:data-[slot=time-input-segment]:text-center **:data-[slot=time-input-segment]:caret-transparent **:data-[slot=time-input-segment]:outline-none **:data-[slot=time-input-segment]:placeholder:text-(--subtle-foreground) **:data-[slot=time-input-segment]:placeholder:opacity-100 **:data-[slot=time-input-segment]:focus:placeholder:text-inherit',
        '**:data-[slot=time-input-segment]:not-supports-[field-sizing:content]:data-[type=year]:w-[4.4ch] **:data-[slot=time-input-segment]:not-supports-[field-sizing:content]:data-[type=dayPeriod]:w-[3.2ch] **:data-[slot=time-input-segment]:supports-[field-sizing:content]:w-auto **:data-[slot=time-input-segment]:supports-[field-sizing:content]:not-data-[type=literal]:[field-sizing:content] **:data-[slot=time-input-segment]:supports-[field-sizing:content]:not-data-[type=literal]:min-w-[2ch] **:data-[slot=time-input-segment]:data-[type=literal]:w-auto **:data-[slot=time-input-segment]:data-[type=literal]:px-0.5 **:data-[slot=time-input-segment]:data-[type=literal]:not-data-invalid:text-muted-foreground',
        '**:data-[slot=time-input-segment]:not-data-invalid:focus:text-(--brand-foreground) **:data-[slot=time-input-segment]:data-invalid:text-(--destructive) **:data-[slot=time-input-segment]:data-invalid:focus:text-(--destructive-foreground) **:data-[slot=time-input-segment]:selection:bg-transparent **:data-[slot=time-input-segment]:focus:selection:text-(--brand-foreground) **:data-[slot=time-input-segment]:data-invalid:focus:selection:text-(--destructive-foreground)',
        // After Keyframery's: one fill glides from segment to segment (280ms on the glide curve) and fades in
        // with focus (160ms). Arriving from outside it appears on the segment clicked rather than sliding there;
        // leaving, it fades where it is, then lets go of its place.
        // Where anchors aren't supported, the focused segment fills itself.
        "[anchor-scope:--kit-seg] before:pointer-events-none before:absolute before:-z-1 before:content-[''] before:rounded-[calc(var(--radius-sm)*2/3)] before:bg-(--brand) data-invalid:before:bg-(--destructive) before:opacity-0",
        'before:top-[anchor(--kit-seg_top)] before:right-[anchor(--kit-seg_right)] before:bottom-[anchor(--kit-seg_bottom)] before:left-[anchor(--kit-seg_left)]',
        'supports-[anchor-name:--kit-seg]:has-[[data-slot=time-input-segment]:focus]:before:opacity-100',
        'before:[transition:top_0s_linear_calc(160ms*var(--motion-speed))_allow-discrete,right_0s_linear_calc(160ms*var(--motion-speed))_allow-discrete,bottom_0s_linear_calc(160ms*var(--motion-speed))_allow-discrete,left_0s_linear_calc(160ms*var(--motion-speed))_allow-discrete,opacity_calc(160ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out)]',
        'has-[[data-slot=time-input-segment]:focus]:before:[transition:top_calc(280ms*var(--motion-speed))_var(--ease-glide),right_calc(280ms*var(--motion-speed))_var(--ease-glide),bottom_calc(280ms*var(--motion-speed))_var(--ease-glide),left_calc(280ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:before:transition-none!',
        '**:data-[slot=time-input-segment]:focus:[anchor-name:--kit-seg]',
        '**:data-[slot=time-input-segment]:not-supports-[anchor-name:--kit-seg]:focus:bg-(--brand) **:data-[slot=time-input-segment]:not-supports-[anchor-name:--kit-seg]:data-invalid:focus:bg-(--destructive) **:data-[slot=time-input-segment]:transition-[color] **:data-[slot=time-input-segment]:duration-[calc(150ms*var(--motion-speed))] **:data-[slot=time-input-segment]:ease-out **:data-[slot=time-input-segment]:motion-reduce:transition-none',
        // The examples wrap it in a ui-sdk Field named c-time-input-field: its label, description and error.
        '[.c-time-input-field:has(&)]:grid [.c-time-input-field:has(&)]:self-start [.c-time-input-field:has(&)]:justify-items-start [.c-time-input-field:has(&)]:gap-(--space-8)',
        '[.c-time-input-field:has(&)_[data-slot=field-label]]:text-foreground [.c-time-input-field:has(&)_[data-slot=field-label]]:text-sm [.c-time-input-field:has(&)_[data-slot=field-label]]:font-label [.c-time-input-field:has(&)_[data-slot=field-label]]:leading-label [.c-time-input-field:has(&)_[data-slot=field-label]]:[text-transform:var(--label-transform)] [.c-time-input-field:has(&)_[data-slot=field-label]]:tracking-(--tracking-label) [.c-time-input-field:has(&)_[data-slot=field-label][data-disabled]]:opacity-40',
        '[.c-time-input-field:has(&)_[data-slot=field-description]]:text-muted-foreground [.c-time-input-field:has(&)_[data-slot=field-description]]:text-sm [.c-time-input-field:has(&)_[data-slot=field-description]]:leading-body [.c-time-input-field:has(&)_[data-slot=field-error]]:text-(--destructive) [.c-time-input-field:has(&)_[data-slot=field-error]]:text-sm [.c-time-input-field:has(&)_[data-slot=field-error]]:leading-body',
        className,
      )}
      {...props}
    />
  )
}

export { TimeInput }
