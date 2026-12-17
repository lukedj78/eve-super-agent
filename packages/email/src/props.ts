import type { AccessCodeEmailProps } from "../emails/access-code.tsx"
import type { WelcomeEmailProps } from "../emails/welcome.tsx"
import type { WorkspaceInviteEmailProps } from "../emails/workspace-invite.tsx"
import { type EmailLocale, translator } from "./i18n.ts"

/** The recipient as the email needs it. `name` is printed: pass null unless it passed the display-name check. */
export type Recipient = { email: string; name: string | null }

export function layoutCopy(locale: EmailLocale) {
  const brand = translator(locale, "Brand")
  return { brand: brand("name"), tagline: brand("tagline") }
}

function greetingOf(locale: EmailLocale, name: string | null) {
  const common = translator(locale, "Email.common")
  return name ? common("greeting", { name }) : common("greetingAnonymous")
}

/** Every string of the access-code email in the recipient's language, ready for the template. */
export function accessCodeProps(
  locale: EmailLocale,
  to: Recipient,
  code: string
): AccessCodeEmailProps & { subject: string } {
  const t = translator(locale, "Email.code")
  return {
    locale,
    code,
    subject: t("subject", { code }),
    layout: layoutCopy(locale),
    copy: {
      preview: t("preview"),
      heading: t("heading"),
      greeting: greetingOf(locale, to.name),
      intro: t("intro"),
      validity: t("validity"),
      ignore: t("ignore"),
      footer: t("footer", { email: to.email }),
    },
  }
}

/** The welcome email: `url` is the chat. */
export function welcomeProps(
  locale: EmailLocale,
  to: Recipient,
  url: string
): WelcomeEmailProps & { subject: string } {
  const t = translator(locale, "Email.welcome")
  return {
    locale,
    url,
    subject: t("subject"),
    layout: layoutCopy(locale),
    copy: {
      preview: t("preview"),
      heading: t("heading"),
      greeting: greetingOf(locale, to.name),
      intro: t("intro"),
      workspace: t("workspace"),
      cta: t("cta"),
      footer: t("footer", { email: to.email }),
    },
  }
}

/** The workspace invitation: `url` is the accept page, `days` how long it works. */
export function workspaceInviteProps(
  locale: EmailLocale,
  to: { email: string },
  invite: { workspace: string; inviter: string; url: string; days: number }
): WorkspaceInviteEmailProps & { subject: string } {
  const t = translator(locale, "Email.invite")
  const vars = { workspace: invite.workspace, inviter: invite.inviter }
  return {
    locale,
    url: invite.url,
    subject: t("subject", vars),
    layout: layoutCopy(locale),
    copy: {
      preview: t("preview", vars),
      heading: t("heading", vars),
      greeting: greetingOf(locale, null),
      intro: t("intro", vars),
      cta: t("cta"),
      validity: t("validity", { days: invite.days }),
      fallback: t("fallback"),
      footer: t("footer", { ...vars, email: to.email }),
    },
  }
}
