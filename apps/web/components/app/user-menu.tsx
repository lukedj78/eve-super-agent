"use client"

import { useLocale, useTranslations } from "next-intl"
import { useTheme } from "next-themes"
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

import { usePathname, useRouter } from "@/i18n/navigation"
import { routing } from "@/i18n/routing"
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
  const { theme = "system", setTheme } = useTheme()
  const locale = useLocale()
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
              <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(String(value))}>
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
                value={locale}
                onValueChange={(value) =>
                  router.replace(pathname, { locale: String(value) })
                }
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
