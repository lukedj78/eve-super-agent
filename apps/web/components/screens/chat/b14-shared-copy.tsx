"use client"

import { useLocale, useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@eve-super-agent/ui/components/marker"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import { Attachments, type FileInfo } from "@/components/chat/attachments"

import { ScreenEmpty, ScreenErrorAlert, type ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  ConversationSkeleton,
  UserMessage,
} from "./conversation"

// B14 · Read-only shared copy of a conversation (/share/[id]), outside the shell. Ours: no template shares a copy
// (T3, T16 and T22 share the live session, B4). The copy is frozen as it was when it was shared: who shared it and
// when sits at the top, the sources the answers used stay readable, and where the composer would be the field says
// it is read-only and offers the one action, carrying the copy into a chat of one's own.

export type CopyTurn =
  | { role: "user"; text: string; files?: FileInfo[] }
  | {
      role: "assistant"
      text: readonly string[]
      sources?: readonly { title: string; detail: string }[]
    }

export type SharedCopy = {
  title: string
  sharedBy: string
  sharedOn: string
  turns: readonly CopyTurn[]
}

export function SharedCopyView({
  copy,
  removed,
  error,
  onRetry,
  onContinue,
}: {
  copy: SharedCopy
  /** The owner stopped sharing it. */
  removed?: boolean
  error?: ScreenError
  onRetry?: () => void
  onContinue?: () => void
}) {
  const t = useTranslations("Screens.B14")
  const locale = useLocale()
  return (
    <div className="flex h-svh flex-col bg-background">
      <TopBar title={removed || error ? undefined : copy.title} />
      <div className="min-h-0 flex-1">
        {removed ? (
          <div className="mx-auto grid h-full w-full max-w-3xl place-items-center px-4 md:px-6">
            <ScreenEmpty
              icon="unlink"
              title={t("removedTitle")}
              description={t("removedDescription", { name: copy.sharedBy })}
              action={
                <Button onClick={onContinue}>
                  <Icon name="plus" />
                  {t("startChat")}
                </Button>
              }
            />
          </div>
        ) : error ? (
          <div className="mx-auto w-full max-w-3xl px-4 pt-6 md:px-6">
            <ScreenErrorAlert
              error={error}
              title={t("errorTitle")}
              onRetry={onRetry}
            />
          </div>
        ) : (
          <ConversationColumn
            composer={
              <ComposerShape
                readOnly
                placeholder={t("readOnly")}
                action={
                  <Button size="sm" onClick={onContinue}>
                    <Icon name="message-square" />
                    {t("continue")}
                  </Button>
                }
              />
            }
          >
            <Marker variant="separator">
              <MarkerContent>
                {t("sharedBy", { name: copy.sharedBy, date: copy.sharedOn })}
              </MarkerContent>
            </Marker>
            {copy.turns.map((turn, index) =>
              turn.role === "user" ? (
                <UserMessage key={index} text={turn.text}>
                  {turn.files && (
                    <Attachments
                      files={turn.files}
                      locale={locale}
                      label={t("files")}
                    />
                  )}
                </UserMessage>
              ) : (
                <AssistantMessage key={index} text={turn.text}>
                  {turn.sources && (
                    <Trace>
                      <TraceCollapsible defaultOpen>
                        <TraceCollapsibleTrigger>
                          <TraceLine>
                            <TraceIcon>
                              <Icon name="file-text" />
                            </TraceIcon>
                            <TraceTitle>
                              {t("sources", { count: turn.sources.length })}
                            </TraceTitle>
                          </TraceLine>
                        </TraceCollapsibleTrigger>
                        <TraceCollapsibleContent>
                          <Trace>
                            {turn.sources.map((source) => (
                              <TraceLine key={source.title}>
                                <TraceTitle>{source.title}</TraceTitle>
                                <TraceDescription>
                                  {source.detail}
                                </TraceDescription>
                              </TraceLine>
                            ))}
                          </Trace>
                        </TraceCollapsibleContent>
                      </TraceCollapsible>
                    </Trace>
                  )}
                </AssistantMessage>
              )
            )}
            <Marker>
              <MarkerIcon>
                <Icon name="lock" />
              </MarkerIcon>
              <MarkerContent>{t("frozen")}</MarkerContent>
            </Marker>
          </ConversationColumn>
        )}
      </div>
    </div>
  )
}

/** The bar of a page outside the shell: the mark, the copy's title and that it is read-only. */
function TopBar({ title }: { title?: string }) {
  const t = useTranslations("Screens.B14")
  return (
    <header className="flex h-14 flex-none items-center gap-3 border-b border-border-muted px-4 md:px-6">
      <span className="flex flex-none items-center gap-2 font-label">
        <Icon name="sparkles" />
        Eve
      </span>
      {title && (
        <>
          <Separator orientation="vertical" className="h-4" />
          <span className="min-w-0 truncate text-sm">{title}</span>
          <Badge variant="secondary" className="ms-auto flex-none">
            <Icon name="eye" />
            {t("badge")}
          </Badge>
        </>
      )}
    </header>
  )
}

/** The copy while it opens: the bar, then the conversation's shape. */
export function SharedCopySkeleton() {
  return (
    <div className="flex h-svh flex-col bg-background">
      <header className="flex h-14 flex-none items-center gap-3 border-b border-border-muted px-4 md:px-6">
        <Skeleton shape="line" className="h-4 w-14" />
        <Skeleton shape="line" className="h-3.5 w-48" />
      </header>
      <div className="min-h-0 flex-1">
        <ConversationSkeleton />
      </div>
    </div>
  )
}
