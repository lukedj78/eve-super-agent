"use client"

import { useTranslations } from "next-intl"
import {
  Bubble,
  BubbleContent,
  BubbleGroup,
} from "@eve-super-agent/ui/components/bubble"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Marker, MarkerContent } from "@eve-super-agent/ui/components/marker"
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@eve-super-agent/ui/components/message"

import { ChannelMock, ThreadNote } from "./channel-parts"

// I4 · iMessage or SMS thread with an approval link (channel: imessage). A text thread with Eve: the person asks in
// plain words, Eve says what it will do and sends a link to approve on the web, never a secret or a payment in the
// thread; once approved there, Eve confirms in the thread. Follows T6 (iMessage linked by a verified number), T21
// (purchase approval on the provider's page through a texted link) and T22 (handoff by link). Ours: the link says
// what it opens and for how long, and the approval shows up in the thread as a note when it happens on the web.

export type TextEntry =
  | { kind: "day"; id: string; label: string }
  | {
      kind: "me" | "eve"
      id: string
      texts: readonly string[]
      footer?: "delivered" | "read"
    }
  | { kind: "link"; id: string; title: string; url: string }
  | { kind: "approved"; id: string; time: string }

export function TextApprovalView({
  place,
  entries,
}: {
  /** Who the thread is with: "Eve · +1 555 0142". */
  place: string
  entries: readonly TextEntry[]
}) {
  const t = useTranslations("Screens.I4")
  return (
    <ChannelMock icon="smartphone" channel={t("channel")} place={place} narrow>
      {entries.map((entry) => {
        switch (entry.kind) {
          case "day":
            return (
              <Marker key={entry.id} variant="separator">
                <MarkerContent>{entry.label}</MarkerContent>
              </Marker>
            )
          case "approved":
            return (
              <ThreadNote key={entry.id} icon="circle-check" indent={false}>
                {t("approvedOnWeb", { time: entry.time })}
              </ThreadNote>
            )
          case "link":
            return (
              <Message key={entry.id}>
                <MessageContent>
                  <Bubble variant="outline">
                    <BubbleContent render={<a href="#" />}>
                      <span className="flex items-start gap-2">
                        <Icon name="link" className="mt-0.5 flex-none" />
                        <span className="grid min-w-0">
                          <span className="font-label">{entry.title}</span>
                          <span className="truncate text-caption text-muted-foreground">
                            {entry.url}
                          </span>
                          <span className="text-caption text-muted-foreground">
                            {t("linkNote")}
                          </span>
                        </span>
                      </span>
                    </BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            )
          default: {
            const mine = entry.kind === "me"
            return (
              <Message key={entry.id} align={mine ? "end" : "start"}>
                <MessageContent>
                  <BubbleGroup>
                    {entry.texts.map((text) => (
                      <Bubble
                        key={text}
                        align={mine ? "end" : "start"}
                        variant={mine ? "muted" : "outline"}
                      >
                        <BubbleContent>{text}</BubbleContent>
                      </Bubble>
                    ))}
                  </BubbleGroup>
                  {entry.footer && (
                    <MessageFooter>{t(entry.footer)}</MessageFooter>
                  )}
                </MessageContent>
              </Message>
            )
          }
        }
      })}
    </ChannelMock>
  )
}
