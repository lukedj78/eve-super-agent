"use client"

import { useTranslations } from "next-intl"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@eve-super-agent/ui/components/sidebar"

import { Link } from "@/i18n/navigation"
import { useActiveChat, useChats } from "@/lib/chat-history"

// On a phone the list of chats lives in the sidebar sheet, right under the Chat group (DESIGN.md, Shell and Chat list):
// the open chat is the active item, and choosing one closes the sheet. On a desktop it is the column beside the
// conversation, so this group is not drawn.
export function SidebarChats() {
  const t = useTranslations("Chat.list")
  const { isMobile, setOpenMobile } = useSidebar()
  const chats = useChats()
  const active = useActiveChat()
  if (!isMobile) return null
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t("title")}</SidebarGroupLabel>
      <SidebarGroupContent>
        {chats?.length === 0 && (
          <p className="m-0 px-2 text-sm text-muted-foreground">
            {t("emptyTitle")}
          </p>
        )}
        <SidebarMenu>
          {chats?.map((chat) => (
            <SidebarMenuItem key={chat.id}>
              <SidebarMenuButton
                render={
                  <Link
                    href={`/chat/${encodeURIComponent(chat.id)}`}
                    onClick={() => setOpenMobile(false)}
                  />
                }
                isActive={chat.id === active}
              >
                <span>{chat.title || t("untitled")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
