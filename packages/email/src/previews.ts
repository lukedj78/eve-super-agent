import type { EmailLocale } from "./i18n.ts"
import {
  type RenderedEmail,
  renderAccessCodeEmail,
  renderCustomerCodeEmail,
  renderWeeklyDigestEmail,
  renderWelcomeEmail,
  renderWorkspaceInviteEmail,
} from "./render.tsx"

export type EmailPreview = {
  id: "code" | "customer-code" | "welcome" | "invite" | "digest"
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
      id: "customer-code",
      name: "Customer chat code",
      message: await renderCustomerCodeEmail(
        locale,
        to,
        "290417",
        "Northwind Goods"
      ),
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
    {
      id: "digest",
      name: "Weekly digest",
      message: await renderWeeklyDigestEmail(locale, to, {
        workspace: "Acme Studio",
        url: `${origin}/${locale}/chat`,
        figures: { done: 14, conversations: 38 },
        waiting: [
          {
            title: "Approve the vendor invoice",
            detail: "$1,240 from Northfield Supply, due Friday",
          },
          {
            title: "Reply to Priya Nair",
            detail: "Question about the renewal terms",
          },
        ],
      }),
    },
  ]
}
