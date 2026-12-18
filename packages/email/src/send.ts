import { Resend } from "resend"

import type { RenderedEmail } from "./render.tsx"

export type EmailEnv = {
  /** A Resend key. Without one, outside production, the email is printed to the server console. */
  RESEND_API_KEY?: string | undefined
  /** The sender, "Eve <hello@mail.example.com>". Until a domain is verified, Resend's test sender works for the account owner only. */
  EMAIL_FROM?: string | undefined
  /** Outside production every email goes here instead of the real recipient; empty: the console. */
  RESEND_DEV_TO?: string | undefined
  /**
   * Every email goes to this address instead of the real recipient, in any environment, with the real recipient in the
   * subject and at the top of the text. For the time being with no verified domain: Resend's test sender delivers to the
   * account owner only. Never committed; set on the host.
   */
  EMAIL_REDIRECT_TO?: string | undefined
  NODE_ENV?: string | undefined
}

/** Delivers one email. Throws on failure, so a code that was not sent is never reported as sent. */
export type SendEmail = (email: RenderedEmail) => Promise<void>

/**
 * Transactional email through Resend. Outside production: with RESEND_DEV_TO every email goes there instead of the real
 * recipient; without it, or without a key, the email is printed to the server console, so sign-in works locally with no
 * account (the code is in it). In production a missing key or sender is an error, never a silent skip.
 */
export function createEmailSender(env: EmailEnv = process.env): SendEmail {
  const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null
  const production = env.NODE_ENV === "production"

  return async (email) => {
    const redirect = env.EMAIL_REDIRECT_TO || null
    const to = redirect ?? (production ? email.to : env.RESEND_DEV_TO || null)
    if (!resend || !env.EMAIL_FROM || !to) {
      if (production)
        throw new Error(
          "Email is not configured: RESEND_API_KEY and EMAIL_FROM are required"
        )
      console.info(`[email] to ${email.to}: ${email.subject}\n${email.text}`)
      return
    }
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: redirect ? `[to ${email.to}] ${email.subject}` : email.subject,
      text: redirect ? `To: ${email.to}\n\n${email.text}` : email.text,
      ...(email.replyTo ? { replyTo: email.replyTo } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
      html: redirect
        ? `<p style="font:12px sans-serif;color:#6b6b6b">To: ${escapeHtml(email.to)}</p>${email.html}`
        : email.html,
    })
    if (error) throw new Error(`Resend refused the email: ${error.name}`)
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}
