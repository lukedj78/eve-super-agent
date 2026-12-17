import {
  PasswordInput as PasswordInputPrimitive,
  PasswordInputControl as PasswordInputControlPrimitive,
  PasswordInputToggle as PasswordInputTogglePrimitive,
} from '@ui-sdk/react/password-input'
import type { ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'
import { inputClass, inputGroupButtonClass, inputGroupClass } from '@eve-super-agent/ui/components/control'
import { Icon } from '@eve-super-agent/ui/components/icon'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

function PasswordInput({
  className,
  ...props
}: WithClassName<ComponentProps<typeof PasswordInputPrimitive>>) {
  return (
    <PasswordInputPrimitive
      className={cn(inputGroupClass, '', className)}
      {...props}
    />
  )
}

function PasswordInputControl({
  className,
  ...props
}: WithClassName<ComponentProps<typeof PasswordInputControlPrimitive>>) {
  return (
    <PasswordInputControlPrimitive
      className={cn(
        inputClass,
        'tracking-[0.04em]',
        // After Keyframery's: shown, the text comes into focus out of a 5px blur, its letters drawing together (420ms).
        'data-visible:animate-[kit-password-reveal_calc(420ms*var(--motion-speed))_var(--ease-out)] motion-reduce:animate-none!',
        className,
      )}
      {...props}
    />
  )
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return <Icon key={crossed ? 'off' : 'on'} name={crossed ? 'eye-off' : 'eye'} />
}

function PasswordInputToggle({
  className,
  children,
  ...props
}: WithClassName<ComponentProps<typeof PasswordInputTogglePrimitive>>) {
  return (
    <PasswordInputTogglePrimitive
      className={cn(
        inputGroupButtonClass,
        'aria-pressed:bg-selected aria-pressed:text-(--selected-icon)',
        // After Keyframery's: a press gives to 0.86 (260ms on the bounce curve), and the new eye pops in turning from
        // -90° and 0.4 (440ms, its fade 200ms).
        '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(260ms*var(--motion-speed))_var(--ease-bounce)] not-data-disabled:active:scale-[0.86]',
        '[&_svg]:[transition:scale_calc(440ms*var(--motion-speed))_var(--ease-bounce),rotate_calc(440ms*var(--motion-speed))_var(--ease-bounce),opacity_calc(200ms*var(--motion-speed))_var(--ease-out)] [&_svg]:starting:scale-[0.4] [&_svg]:starting:-rotate-90 [&_svg]:starting:opacity-0',
        'motion-reduce:transition-none! motion-reduce:[&_svg]:transition-none!',
        className,
      )}
      {...props}
    >
      {children ?? ((state) => <EyeIcon crossed={state.visible} />)}
    </PasswordInputTogglePrimitive>
  )
}

/**
 * A Caps Lock mark inside the field: it pops in while Caps Lock is on and the field has focus (after Keyframery's,
 * 380ms on the bounce curve), and says so to a screen reader. Place it before the toggle.
 */
function PasswordInputCapsLock({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="password-input-caps-lock"
      title="Caps Lock is on"
      className={cn(
        'hidden size-6 flex-none place-items-center rounded-[var(--radius-sm)] bg-accent text-foreground [&_svg]:size-3.5 in-data-capslock:grid',
        '[transition:opacity_calc(200ms*var(--motion-speed))_var(--ease-out),scale_calc(380ms*var(--motion-speed))_var(--ease-bounce),display_calc(380ms*var(--motion-speed))_allow-discrete] starting:scale-50 starting:opacity-0 motion-reduce:transition-none!',
        className,
      )}
      {...props}
    >
      <Icon name="arrow-big-up" />
      <span className="sr-only">Caps Lock is on</span>
    </span>
  )
}

export { PasswordInput, PasswordInputCapsLock, PasswordInputControl, PasswordInputToggle }
