'use client'

// A link the agent bridge sees. createAgent reads ui-sdk's primitives, so a
// plain <Link> or <a> is out of its reach: an agent can't press "Edit", a tab
// that is a route or "Download the PDF". These wrap ui-sdk's Button around the
// link and render the link itself (its role, href, new tab and prefetch stay):
// - AgentLink: a page of the app, through next/link (or the `link` you pass,
//   such as next-intl's Link);
// - AgentExternalLink: a page of another site, in a new tab;
// - AgentAnchor: a plain anchor that stays in the tab (a file to download, a
//   route handler).
// They look like a link (`variant="link"`) unless told otherwise: any of the
// Button's variants and sizes (`variant="outline"` for a link that looks like a
// button), or `bare` for a link that wraps something with a look of its own (a
// card, a row, a figure).
import { Button as ButtonPrimitive } from '@ui-sdk/react/button'
import NextLink from 'next/link'
import type { ComponentProps, ComponentType } from 'react'
import { buttonClass, type ButtonSize, type ButtonVariant } from '@eve-super-agent/ui/components/button'

type AgentLinkLook = {
  /** The Button's variants, `link` by default; `bare` adds no look of its own. */
  variant?: ButtonVariant | 'bare'
  size?: ButtonSize
}

function lookOf({ variant = 'link', size }: AgentLinkLook, className?: string): string | undefined {
  if (variant === 'bare') return className
  return buttonClass({ variant, size: size ?? (variant === 'link' ? 'inline' : undefined), className })
}

type AgentLinkProps = ComponentProps<typeof NextLink> &
  AgentLinkLook & {
    /** The app's Link, when it isn't next/link: next-intl's, which adds the locale. It takes the other props. */
    link?: ComponentType<ComponentProps<typeof NextLink>>
  }

function AgentLink({ link: Link = NextLink, variant, size, className, children, 'aria-label': label, ...props }: AgentLinkProps) {
  return (
    <ButtonPrimitive className={lookOf({ variant, size }, className)} aria-label={label} render={<Link {...props} />}>
      {children}
    </ButtonPrimitive>
  )
}

function AgentExternalLink({ variant, size, className, children, 'aria-label': label, ...props }: ComponentProps<'a'> & AgentLinkLook) {
  return (
    <ButtonPrimitive
      className={lookOf({ variant, size }, className)}
      aria-label={label}
      render={<a target="_blank" rel="noopener noreferrer" {...props} />}
    >
      {children}
    </ButtonPrimitive>
  )
}

function AgentAnchor({ variant, size, className, children, 'aria-label': label, ...props }: ComponentProps<'a'> & AgentLinkLook) {
  return (
    <ButtonPrimitive className={lookOf({ variant, size }, className)} aria-label={label} render={<a {...props} />}>
      {children}
    </ButtonPrimitive>
  )
}

export { AgentAnchor, AgentExternalLink, AgentLink }
export type { AgentLinkLook, AgentLinkProps }
