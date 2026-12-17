/**
 * The emails sign-in and tenants send: the six-digit access code, the welcome (once per account) and the workspace
 * invitation, in English or Italian. The templates (React Email + Tailwind) and their copy live in
 * @eve-super-agent/email.
 */
import {
  type EmailLocale,
  type RenderedEmail,
  renderAccessCodeEmail,
  renderWelcomeEmail,
  renderWorkspaceInviteEmail,
} from "@eve-super-agent/email"

import { isSafeDisplayName } from "./display-name.ts"

/** Delivers one email. The app implements it with Resend; tests capture it. Must throw on failure. */
export type SendAuthEmail = (email: RenderedEmail) => Promise<void>

/** The header the sign-in pages send with a code request, so the email is in the language of the page. */
export const LOCALE_HEADER = "x-eve-locale"

/**
 * The language of an email: the page's own locale (LOCALE_HEADER), else the path of the page that asked (Referer,
 * `/it/sign-in`), else English.
 */
export function localeOfRequest(
  headers: Headers | undefined | null
): EmailLocale {
  const explicit = headers?.get(LOCALE_HEADER)
  if (explicit === "it" || explicit === "en") return explicit
  try {
    const referer = headers?.get("referer")
    if (referer && /^\/it(\/|$)/.test(new URL(referer).pathname)) return "it"
  } catch {
    // An unreadable Referer says nothing about the language.
  }
  return "en"
}

const safeName = (name: string | null | undefined) =>
  name && isSafeDisplayName(name) ? name.trim() : null

/** The access-code email. A name is printed only when it passed the display-name check. */
export function accessCodeEmail(
  to: { email: string; name: string | null | undefined },
  code: string,
  locale: EmailLocale
) {
  return renderAccessCodeEmail(
    locale,
    { email: to.email, name: safeName(to.name) },
    code
  )
}

/** The welcome email of a new account, with a link to the chat on this app's origin. */
export function welcomeEmail(
  to: { email: string; name: string | null | undefined },
  origin: string,
  locale: EmailLocale
) {
  return renderWelcomeEmail(
    locale,
    { email: to.email, name: safeName(to.name) },
    `${origin.replace(/\/$/, "")}/${locale}/chat`
  )
}

/** The invitation to a workspace, with the accept link on this app's origin. */
export function workspaceInviteEmail(
  to: { email: string },
  invite: {
    workspace: string
    inviter: string
    invitationId: string
    days: number
  },
  origin: string,
  locale: EmailLocale
) {
  return renderWorkspaceInviteEmail(locale, to, {
    workspace: invite.workspace,
    inviter: invite.inviter,
    url: `${origin.replace(/\/$/, "")}/${locale}/invite/${invite.invitationId}`,
    days: invite.days,
  })
}
