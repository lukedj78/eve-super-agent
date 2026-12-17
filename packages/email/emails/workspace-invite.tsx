import { Text } from "react-email"

import { EmailLayout, type LayoutCopy } from "./_layout.tsx"
import { CtaButton } from "./_parts.tsx"

export type WorkspaceInviteEmailProps = {
  locale: string
  /** The page that accepts the invitation (A5), on the app's public origin. */
  url: string
  layout: LayoutCopy
  copy: {
    preview: string
    heading: string
    greeting: string
    intro: string
    cta: string
    validity: string
    fallback: string
    footer: string
  }
}

/** An invitation to join a workspace: one button to the accept page, and the plain address under it. */
export default function WorkspaceInviteEmail({ locale, url, layout, copy }: WorkspaceInviteEmailProps) {
  return (
    <EmailLayout locale={locale} preview={copy.preview} heading={copy.heading} footer={copy.footer} layout={layout}>
      <Text className="m-0 text-body">{copy.greeting}</Text>
      <Text className="m-0 mt-[16px] text-body text-on-surface-strong">{copy.intro}</Text>
      <Text className="m-0 mt-[24px]">
        <CtaButton href={url}>{copy.cta}</CtaButton>
      </Text>
      <Text className="m-0 mt-[24px] text-label text-on-surface-muted">{copy.validity}</Text>
      <Text className="m-0 mt-[16px] text-small text-on-surface-muted">{copy.fallback}</Text>
      <Text className="m-0 text-small break-all text-link">{url}</Text>
    </EmailLayout>
  )
}

WorkspaceInviteEmail.PreviewProps = {
  locale: "it",
  url: "https://eve.example.com/it/invite/7Hk2x9Qa",
  layout: { brand: "Eve", tagline: "Eve · un agente per il tuo team" },
  copy: {
    preview: "Maya ti ha invitato in Acme Studio.",
    heading: "Sei invitato in Acme Studio",
    greeting: "Ciao,",
    intro: "Maya Rossi ti ha invitato a entrare nello spazio di lavoro Acme Studio su Eve.",
    cta: "Accetta l’invito",
    validity: "Il link vale 7 giorni. Accedi con la tua email e un codice, senza password.",
    fallback: "Se il pulsante non funziona, copia questo indirizzo nel browser:",
    footer: "Hai ricevuto questa email perché Maya Rossi ha invitato luca@example.com in Acme Studio.",
  },
} satisfies WorkspaceInviteEmailProps
