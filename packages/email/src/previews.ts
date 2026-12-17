import type { EmailLocale } from "./i18n.ts"
import {
  type RenderedEmail,
  renderAccessCodeEmail,
  renderWelcomeEmail,
  renderWorkspaceInviteEmail,
} from "./render.tsx"

export type EmailPreview = {
  id: "code" | "welcome" | "invite"
  name: string
  message: RenderedEmail
}

/** Every email rendered through the real renderer and copy, with fixed data: the previews and the tests use it. */
export async function emailPreviews(
  locale: EmailLocale
): Promise<EmailPreview[]> {
  const to = { email: "maya@example.com", name: "Maya" }
  const origin = "https://eve.example.com"
  return [
    {
      id: "code",
      name: "Access code",
      message: await renderAccessCodeEmail(locale, to, "481902"),
    },
    {
      id: "welcome",
      name: "Welcome",
      message: await renderWelcomeEmail(locale, to, `${origin}/${locale}/chat`),
    },
    {
      id: "invite",
      name: "Workspace invite",
      message: await renderWorkspaceInviteEmail(
        locale,
        { email: to.email },
        {
          workspace: "Acme Studio",
          inviter: "Maya Rossi",
          url: `${origin}/${locale}/invite/7Hk2x9Qa`,
          days: 7,
        }
      ),
    },
  ]
}
