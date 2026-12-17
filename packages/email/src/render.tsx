import { render } from "react-email"

import AccessCodeEmail from "../emails/access-code.tsx"
import WelcomeEmail from "../emails/welcome.tsx"
import WorkspaceInviteEmail from "../emails/workspace-invite.tsx"
import type { EmailLocale } from "./i18n.ts"
import {
  accessCodeProps,
  type Recipient,
  welcomeProps,
  workspaceInviteProps,
} from "./props.ts"

/** What a sender needs: no attachments and no remote images, so opening the email loads nothing from outside. */
export type RenderedEmail = {
  to: string
  subject: string
  html: string
  text: string
}

/**
 * The sign-in email (the six-digit access code) as subject, HTML and plain text. The text is written, not derived
 * from the HTML: greeting first, then the code on its own line, so it reads well in a text-only client.
 */
export async function renderAccessCodeEmail(
  locale: EmailLocale,
  to: Recipient,
  code: string
): Promise<RenderedEmail> {
  const { subject, ...props } = accessCodeProps(locale, to, code)
  const html = await render(<AccessCodeEmail {...props} />)
  const c = props.copy
  const text = `${c.greeting}\n\n${c.intro}\n\n${code}\n${c.validity}\n\n${c.ignore}\n\n${c.footer}\n`
  return { to: to.email, subject, html, text }
}

/** The welcome email, with the link to the chat. */
export async function renderWelcomeEmail(
  locale: EmailLocale,
  to: Recipient,
  url: string
): Promise<RenderedEmail> {
  const { subject, ...props } = welcomeProps(locale, to, url)
  const html = await render(<WelcomeEmail {...props} />)
  const c = props.copy
  const text = `${c.greeting}\n\n${c.intro}\n${c.workspace}\n\n${c.cta}: ${url}\n\n${c.footer}\n`
  return { to: to.email, subject, html, text }
}

/** The invitation to join a workspace. Text: greeting, intro, link on its own line. */
export async function renderWorkspaceInviteEmail(
  locale: EmailLocale,
  to: { email: string },
  invite: { workspace: string; inviter: string; url: string; days: number }
): Promise<RenderedEmail> {
  const { subject, ...props } = workspaceInviteProps(locale, to, invite)
  const html = await render(<WorkspaceInviteEmail {...props} />)
  const c = props.copy
  const text = `${c.greeting}\n\n${c.intro}\n\n${invite.url}\n\n${c.validity}\n\n${c.footer}\n`
  return { to: to.email, subject, html, text }
}
