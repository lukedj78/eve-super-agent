import { Text } from "react-email"

import { EmailLayout, type LayoutCopy } from "./_layout.tsx"
import { CtaButton } from "./_parts.tsx"

export type WelcomeEmailProps = {
  locale: string
  /** The chat, on the app's public origin. */
  url: string
  layout: LayoutCopy
  copy: {
    preview: string
    heading: string
    greeting: string
    intro: string
    workspace: string
    cta: string
    footer: string
  }
}

/** Sent once, when the account is created: the workspace is ready, the next step is the chat. */
export default function WelcomeEmail({ locale, url, layout, copy }: WelcomeEmailProps) {
  return (
    <EmailLayout locale={locale} preview={copy.preview} heading={copy.heading} footer={copy.footer} layout={layout}>
      <Text className="m-0 text-body">{copy.greeting}</Text>
      <Text className="m-0 mt-[16px] text-body text-on-surface-strong">{copy.intro}</Text>
      <Text className="m-0 mt-[16px] text-body text-on-surface-strong">{copy.workspace}</Text>
      <Text className="m-0 mt-[24px]">
        <CtaButton href={url}>{copy.cta}</CtaButton>
      </Text>
    </EmailLayout>
  )
}

WelcomeEmail.PreviewProps = {
  locale: "it",
  url: "https://eve.example.com/it/chat",
  layout: { brand: "Eve", tagline: "Eve · un agente per il tuo team" },
  copy: {
    preview: "Il tuo spazio di lavoro è pronto.",
    heading: "Benvenuta in Eve",
    greeting: "Ciao Maya,",
    intro: "Il tuo account è pronto. Eve è un agente con approvazioni che controlli tu.",
    workspace: "Puoi invitare il tuo team dalle impostazioni dello spazio di lavoro.",
    cta: "Apri la chat",
    footer: "Hai ricevuto questa email perché hai creato un account Eve con maya@example.com.",
  },
} satisfies WelcomeEmailProps
