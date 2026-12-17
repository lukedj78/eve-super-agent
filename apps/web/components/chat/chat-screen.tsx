"use client"

import { useTranslations } from "next-intl"
import { activeTurn } from "eve/events"
import { useEveAgent } from "eve/react"
import { Alert, AlertDescription, AlertTitle } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@eve-super-agent/ui/components/empty"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@eve-super-agent/ui/components/message-scroller"
import { SidebarTrigger } from "@eve-super-agent/ui/components/sidebar"

import { Composer } from "./composer"
import { MessageView, type Answer } from "./message-view"

const suggestions = ["summary", "reply", "plan"] as const

/**
 * The chat (T-10, wireframes B1 and B2): one `useEveAgent` session, streamed, with approvals and
 * questions drawn in the conversation where the turn asked them. The browser talks to /eve/v1 on
 * this origin; `withEve` forwards that to apps/agent.
 */
export function ChatScreen({ name }: { name?: string | undefined }) {
  const t = useTranslations("Chat")
  const agent = useEveAgent()
  const turn = activeTurn(agent.view)
  const busy = agent.status === "busy"
  const resuming = agent.status === "resuming"
  const empty = agent.messages.length === 0
  const send = (text: string) => void agent.send(text)
  const answer = (value: Answer) => void agent.respond([value])

  return (
    <div className="flex h-svh min-h-0 flex-col">
      <header className="flex flex-none items-center gap-3 px-4 py-3">
        <SidebarTrigger aria-label={t("toggleSidebar")} />
        <h1 className="m-0 text-(length:--text-subheading) font-(--font-weight-heading)">{t("title")}</h1>
      </header>
      {empty ? (
        <div className="grid flex-1 place-items-center p-6">
          <Empty>
            <EmptyHeader>
              <EmptyTitle render={<h2 />}>{name ? t("greetingNamed", { name }) : t("greeting")}</EmptyTitle>
              <EmptyDescription>{t("hint")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((key) => (
                  <Button key={key} variant="outline" size="sm" disabled={resuming} onClick={() => send(t(`suggestions.${key}.prompt`))}>
                    {t(`suggestions.${key}.label`)}
                  </Button>
                ))}
              </div>
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <MessageScrollerProvider>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport aria-label={t("conversation")}>
              <div className="mx-auto box-border w-full max-w-[42rem] p-6 max-md:px-4">
                <MessageScrollerContent>
                  {agent.messages.map((message) => (
                    <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
                      <MessageView message={message} onAnswer={answer} answering={resuming} />
                    </MessageScrollerItem>
                  ))}
                </MessageScrollerContent>
              </div>
            </MessageScrollerViewport>
            <MessageScrollerButton variant="outline" label={t("scrollToLatest")} />
          </MessageScroller>
        </MessageScrollerProvider>
      )}
      <div className="mx-auto box-border grid w-full max-w-[42rem] flex-none gap-3 px-6 pb-6 max-md:px-4 max-md:pb-4">
        {agent.error && (
          <Alert variant="destructive">
            <AlertTitle>{t("error.title")}</AlertTitle>
            <AlertDescription>{t("error.description")}</AlertDescription>
          </Alert>
        )}
        <Composer busy={busy || turn !== undefined} disabled={resuming} onSend={send} onStop={() => void agent.cancel()} />
      </div>
    </div>
  )
}
