"use client"

import { useLocale, useTranslations } from "next-intl"
import { useRef, useState } from "react"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  SidebarMenu,
  SidebarMenuItem,
  sidebarMenuButtonProps,
} from "@eve-super-agent/ui/components/sidebar"

import { useThemeChoice } from "@/components/theme-provider"
import { usePathname, useRouter } from "@/i18n/navigation"
import { routing } from "@/i18n/routing"
import { afterTransitions } from "@/lib/after-transitions"
import { authClient } from "@/lib/auth-client"

const LANGUAGES: Record<string, string> = { en: "English", it: "Italiano" }

/** "Maya Rossi" → "MR"; one word gives its first two letters. */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters =
    words.length > 1
      ? `${words[0]![0]}${words.at(-1)![0]}`
      : (words[0] ?? "?").slice(0, 2)
  return letters.toLocaleUpperCase()
}

export type UserMenuPerson = { name: string; email: string; workspace?: string }

// The one button at the foot of the sidebar (DESIGN.md, User menu): avatar, name, email under it, chevrons. It opens
// a menu above itself, as wide as the sidebar: who and where, Profile, the theme, the language, then Sign out. The
// other settings pages are in the sidebar's Settings group.
export function UserMenu({ user }: { user: UserMenuPerson }) {
  const t = useTranslations("UserMenu")
  // Both groups move their dot to the new choice first, then apply it: a theme swap turns transitions off and a new
  // locale mounts the layout again, and either would cut the slide short.
  const [theme = "system", chooseTheme] = useThemeChoice()
  const themeGroup = useRef<HTMLDivElement>(null)
  const locale = useLocale()
  const [pendingLocale, setPendingLocale] = useState<string | null>(null)
  const localeGroup = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const router = useRouter()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            {...sidebarMenuButtonProps({ size: "lg" })}
          >
            {/* 4px over each side: its centre on the icons' column, the name on the labels' (DESIGN.md, Shell). */}
            <Avatar size="sm" className="-mx-1">
              <AvatarFallback>{initials(user.name)}</AvatarFallback>
            </Avatar>
            <span className="sr-only">{t("account")}</span>
            <span className="grid min-w-0 flex-1 text-start leading-tight">
              <span className="truncate">{user.name}</span>
              <span className="truncate text-caption text-muted-foreground">
                {user.email}
              </span>
            </span>
            <Icon name="chevrons-up-down" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            <DropdownMenuGroup>
              <DropdownMenuLabel variant="identity">
                <Avatar size="sm">
                  <AvatarFallback>{initials(user.name)}</AvatarFallback>
                </Avatar>
                <span className="grid min-w-0">
                  <span className="truncate text-sm text-foreground">
                    {user.name}
                  </span>
                  <span className="truncate">{user.email}</span>
                  {user.workspace && (
                    <span className="truncate">{user.workspace}</span>
                  )}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => router.push("/settings/profile")}>
                <DropdownMenuItemIcon>
                  <Icon name="user" />
                </DropdownMenuItemIcon>
                {t("profile")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("theme")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                ref={themeGroup}
                value={theme}
                onValueChange={(value) => chooseTheme(String(value), themeGroup.current)}
              >
                {(["light", "dark", "system"] as const).map((value) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {t(`themes.${value}`)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("language")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                ref={localeGroup}
                value={pendingLocale ?? locale}
                onValueChange={(value) => {
                  const next = String(value)
                  setPendingLocale(next)
                  afterTransitions(localeGroup.current, () =>
                    router.replace(pathname, { locale: next }),
                  )
                }}
              >
                {routing.locales.map((value) => (
                  <DropdownMenuRadioItem key={value} value={value} lang={value}>
                    {LANGUAGES[value] ?? value}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await authClient.signOut()
                router.replace("/sign-in")
              }}
            >
              <DropdownMenuItemIcon>
                <Icon name="log-out" />
              </DropdownMenuItemIcon>
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
