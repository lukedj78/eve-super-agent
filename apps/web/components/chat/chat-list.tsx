"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { sidebarGroupLabelClass } from "@eve-super-agent/ui/components/sidebar"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { cn } from "@eve-super-agent/ui/lib/cn"

import { Link, usePathname, useRouter } from "@/i18n/navigation"
import {
  forgetChat,
  startNewChat,
  useActiveChat,
  useChats,
  type ChatEntry,
} from "@/lib/chat-history"
import { confirmText } from "@/components/agent/confirm-text"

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
      <h2 className={cn(sidebarGroupLabelClass, "m-0 px-0")}>
        {t("list.title")}
      </h2>
      {chats === null ? (
        <div className="grid gap-2" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="grid gap-2 px-4 py-3">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : chats.length === 0 ? (
        // An empty side column is one muted line under its label (DESIGN.md, Empty states).
        <p className="m-0 text-sm text-muted-foreground">
          {t("list.emptyTitle")}
        </p>
      ) : (
        <ul className="m-0 grid list-none gap-1 p-0">
          {chats.map((chat) => (
            <ChatRow
              key={chat.id}
              chat={chat}
              active={chat.id === active}
              onNavigate={onNavigate}
              onLeave={newChat}
            />
          ))}
        </ul>
      )}
    </nav>
  )
}

/**
 * A chat in the list: its title and when, and on hover a menu with Delete, which asks first. Deleting the chat on
 * screen opens a new chat (`onLeave`), so the screen does not put it back.
 */
function ChatRow({
  chat,
  active,
  onNavigate,
  onLeave,
}: {
  chat: ChatEntry
  active: boolean
  onNavigate?: (() => void) | undefined
  onLeave: () => void
}) {
  const t = useTranslations("Chat.list")
  const locale = useLocale()
  const [confirming, setConfirming] = useState(false)
  const title = chat.title || t("untitled")
  return (
    <li className="relative">
      <Item
        size="sm"
        render={
          <Link
            href={`/chat/${encodeURIComponent(chat.id)}`}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
          />
        }
      >
        <ItemContent>
          <ItemTitle>{title}</ItemTitle>
          <ItemDescription>{when(chat.updatedAt, locale)}</ItemDescription>
        </ItemContent>
      </Item>
      <DropdownMenu>
        <DropdownMenuTrigger
          variant="ghost"
          size="icon-sm"
          aria-label={t("actions", { title })}
          reveal
          className="absolute end-2 top-1/2 -translate-y-1/2"
        >
          <Icon name="more-horizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            <DropdownMenuItemIcon>
              <Icon name="trash" />
            </DropdownMenuItemIcon>
            {t("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle", { title })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(t("deleteTitle", { title }))}
              variant="destructive"
              onClick={() => {
                setConfirming(false)
                if (active) onLeave()
                forgetChat(chat.id)
              }}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
