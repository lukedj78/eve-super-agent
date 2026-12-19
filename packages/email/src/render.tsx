import { render } from "react-email"

import AccessCodeEmail from "../emails/access-code.tsx"
import WeeklyDigestEmail from "../emails/weekly-digest.tsx"
import WelcomeEmail from "../emails/welcome.tsx"
import WorkspaceInviteEmail from "../emails/workspace-invite.tsx"
import { type EmailLocale, translator } from "./i18n.ts"
import {
  accessCodeProps,
  customerCodeProps,
  type DigestInput,
  type Recipient,
  weeklyDigestProps,
  welcomeProps,
  workspaceInviteProps,
} from "./props.ts"

/** What a sender needs: no attachments and no remote images, so opening the email loads nothing from outside. */
export type RenderedEmail = {
  to: string
  subject: string
  html: string
  text: string
  /** Where a reply goes, when it is not the sender: Eve's own address, which reads replies (I3). */
  replyTo?: string
  /** Threading headers, so an answer lands in the conversation it answers: In-Reply-To, References. */
  headers?: Record<string, string>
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

/** The customer's code (I9): written like the access code, the code on its own line in the text. */
export async function renderCustomerCodeEmail(
  locale: EmailLocale,
  to: Recipient,
  code: string,
  business: string
): Promise<RenderedEmail> {
  const { subject, ...props } = customerCodeProps(locale, to, code, business)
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

/** The Monday email (I3). Text: greeting, the figures, then each waiting item with its number, then how to reply. */
export async function renderWeeklyDigestEmail(
  locale: EmailLocale,
  to: Recipient,
  digest: DigestInput
): Promise<RenderedEmail> {
  const { subject, ...props } = weeklyDigestProps(locale, to, digest)
  const html = await render(<WeeklyDigestEmail {...props} />)
  const c = props.copy
  const list = digest.waiting.length
    ? digest.waiting
        .map(
          (item, i) =>
            `${i + 1}. ${item.title}${item.detail ? ` · ${item.detail}` : ""}`
        )
        .join("\n") + `\n\n${c.replyHint}`
    : c.nothingWaiting
  const text = [
    c.greeting,
    `${c.done}: ${props.figures.done}\n${c.conversations}: ${props.figures.conversations}\n${c.waiting}: ${props.figures.waiting}`,
    `${c.waitingList}\n${list}`,
    `${c.cta}: ${digest.url}`,
    c.footer,
  ].join("\n\n")
  return { to: to.email, subject, html: html, text: `${text}\n` }
}

/**
 * Eve's answer to a reply (I3), in the same thread: plain sentences, as an email client shows a reply. `lines` are
 * already in the person's language (`digestWords`).
 */
export function renderDigestAnswer(
  to: string,
  subject: string,
  lines: readonly string[]
): RenderedEmail {
  const text = lines.join("\n\n")
  const html = lines
    .map(
      (line) =>
        `<p style="margin:0 0 16px;font:16px/24px sans-serif;color:#0c0a08">${escapeHtml(line)}</p>`
    )
    .join("")
  return {
    to,
    subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
    html,
    text: `${text}\n`,
  }
}

/** The words of Eve's answers to a reply, in the person's language. */
export const digestWords = (locale: EmailLocale) =>
  translator(locale, "Email.digest")

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}
