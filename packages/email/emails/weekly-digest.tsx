import { Column, Row, Section, Text } from "react-email"

import { EmailLayout, type LayoutCopy } from "./_layout.tsx"
import { CtaButton } from "./_parts.tsx"

export type WeeklyDigestEmailProps = {
  locale: string
  /** The app, to open what waits. */
  url: string
  figures: { done: number; conversations: number; waiting: number }
  /** What waits on the person, in the order of their numbers. */
  waiting: readonly { title: string; detail: string }[]
  layout: LayoutCopy
  copy: {
    preview: string
    heading: string
    greeting: string
    done: string
    conversations: string
    waiting: string
    waitingList: string
    nothingWaiting: string
    replyHint: string
    cta: string
    footer: string
  }
}

/** The same space on each side of the middle tile, so the three tiles are the same width. */
const GAPS = ["pr-[6px]", "px-[3px]", "pl-[6px]"] as const

/**
 * The Monday email (I3): the week in three figures, then what waits on the person, numbered, so a reply like
 * "approve 1" acts on it. Eve acts only on replies from the person's own address that pass the sender checks.
 */
export default function WeeklyDigestEmail({
  locale,
  url,
  figures,
  waiting,
  layout,
  copy,
}: WeeklyDigestEmailProps) {
  const tiles = [
    { label: copy.done, value: figures.done },
    { label: copy.conversations, value: figures.conversations },
    { label: copy.waiting, value: figures.waiting },
  ]
  return (
    <EmailLayout
      locale={locale}
      preview={copy.preview}
      heading={copy.heading}
      footer={copy.footer}
      layout={layout}
    >
      <Text className="text-on-surface-strong m-0 text-body">
        {copy.greeting}
      </Text>
      <Row className="mt-[24px]">
        {tiles.map((tile, i) => (
          <Column key={tile.label} className={`w-1/3 align-top ${GAPS[i]}`}>
            <Section className="rounded-control border border-solid border-outline px-[12px] py-[12px]">
              <Text className="m-0 text-small whitespace-nowrap text-on-surface-muted">{tile.label}</Text>
              <Text className="m-0 mt-[4px] text-brand font-semibold text-on-surface">{tile.value}</Text>
            </Section>
          </Column>
        ))}
      </Row>
      <Text className="text-small text-on-surface-muted m-0 mt-[24px]">
        {copy.waitingList}
      </Text>
      {waiting.length === 0 ? (
        <Text className="text-on-surface-strong m-0 mt-[8px] text-body">
          {copy.nothingWaiting}
        </Text>
      ) : (
        waiting.map((item, i) => (
          <Section
            key={`${i}-${item.title}`}
            className="rounded-control border-outline mt-[8px] border border-solid px-[16px] py-[12px]"
          >
            <Row>
              <Column className="w-[32px] align-top">
                <Text className="text-label text-on-surface m-0 font-semibold">
                  {i + 1}
                </Text>
              </Column>
              <Column className="align-top">
                <Text className="text-label text-on-surface m-0 font-medium">
                  {item.title}
                </Text>
                {item.detail ? (
                  <Text className="text-small text-on-surface-muted m-0">
                    {item.detail}
                  </Text>
                ) : null}
              </Column>
            </Row>
          </Section>
        ))
      )}
      {waiting.length > 0 ? (
        <Text className="text-small text-on-surface-muted m-0 mt-[16px]">
          {copy.replyHint}
        </Text>
      ) : null}
      <Text className="m-0 mt-[24px]">
        <CtaButton href={url}>{copy.cta}</CtaButton>
      </Text>
    </EmailLayout>
  )
}

WeeklyDigestEmail.PreviewProps = {
  locale: "en",
  url: "https://eve.example.com/en/chat",
  figures: { done: 14, conversations: 38, waiting: 3 },
  waiting: [
    {
      title: "Approve the vendor invoice",
      detail: "$1,240 from Northfield Supply, due Friday",
    },
    {
      title: "Reply to Priya Nair",
      detail: "Question about the renewal terms",
    },
    {
      title: "Review pull request #482",
      detail: "Fix rounding in invoice totals",
    },
  ],
  layout: {
    brand: "Eve",
    tagline: "Eve · an agent for your team, with approvals you control",
  },
  copy: {
    preview: "14 tasks done, 3 waiting on you.",
    heading: "Your week at Acme Studio",
    greeting:
      "Good morning, Maya. Here is what happened this week and what is waiting for you.",
    done: "Tasks done",
    conversations: "Conversations",
    waiting: "Waiting",
    waitingList: "Waiting on you",
    nothingWaiting: "Nothing is waiting on you.",
    replyHint:
      'Reply with the number and what to do, like "approve 1". Eve acts only on replies from your own address and confirms in this thread.',
    cta: "Open Eve",
    footer:
      "You received this email because you are a member of Acme Studio on Eve, as maya@example.com.",
  },
} satisfies WeeklyDigestEmailProps
