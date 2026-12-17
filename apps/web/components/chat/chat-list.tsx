"use client"

import { useLocale, useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { startNewChat, useActiveChat, useChats } from "@/lib/chat-history"

/** "Today", "Yesterday", then the date, in the page's language. */
function when(time: number, locale: string) {
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) /
      86_400_000
  )
  if (days >= 0 && days <= 1) {
    const word = new Intl.RelativeTimeFormat(locale, {
      numeric: "auto",
    }).format(-days, "day")
    return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1)
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(time)
}

/**
 * The chats this browser has opened (wireframes B1 and B2, the middle column; a sheet on a phone).
 * See lib/chat-history.ts for why the list is local, one per person and workspace.
 */
export function ChatList({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("Chat")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const chats = useChats()
  const active = useActiveChat()

  const newChat = () => {
    startNewChat()
    onNavigate?.()
    // A new chat that already has a session shows /chat/{id} in the address bar without Next knowing
    // (see ChatScreen), so Next sees "/chat" here and would do nothing: put the address back by hand.
    if (pathname === "/chat") {
      History.prototype.replaceState.call(
        window.history,
        window.history.state,
        "",
        `/${locale}/chat`
      )
    } else {
      router.push("/chat")
    }
  }

  return (
    <nav aria-label={t("list.label")} className="grid content-start gap-3 p-4">
      <Button variant="outline" onClick={newChat}>
        {t("list.new")}
      </Button>
      <h2 className="m-0 text-caption font-label tracking-(--tracking-label) text-muted-foreground uppercase">
        {t("list.title")}
      </h2>
      {chats === null ? (
        <div className="grid gap-4" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="grid gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : chats.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle render={<h3 />}>{t("list.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("list.emptyHint")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup>
          {chats.map((chat) => (
            <Item
              key={chat.id}
              size="sm"
              variant={chat.id === active ? "muted" : "default"}
              render={
                <Link
                  href={`/chat/${encodeURIComponent(chat.id)}`}
                  onClick={onNavigate}
                  aria-current={chat.id === active ? "page" : undefined}
                />
              }
            >
              <ItemContent>
                <ItemTitle>{chat.title || t("list.untitled")}</ItemTitle>
                <ItemDescription>
                  {when(chat.updatedAt, locale)}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
    </nav>
  )
}
