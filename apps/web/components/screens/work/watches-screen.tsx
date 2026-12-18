"use client"

import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import { addWatch } from "@/lib/watches/actions"

import {
  WatchesView,
  type Watch,
  type WatchAlert,
  type WatchFilter,
} from "./e10-watches"

/** The watches page (E10) with its filter kept in the address, the new watch saved on the server, and the chat a click away. */
export function WatchesScreen(props: {
  watches: Watch[]
  alerts: WatchAlert[]
  filter: WatchFilter
}) {
  const t = useTranslations("Screens.E10")
  const router = useRouter()
  const pathname = usePathname()
  return (
    <WatchesView
      {...props}
      onFilterChange={(filter) =>
        router.replace(
          filter === "all" ? pathname : `${pathname}?kind=${filter}`
        )
      }
      onCreate={addWatch}
      onAskEve={() =>
        router.push(`/chat?draft=${encodeURIComponent(t("watchDraft"))}`)
      }
    />
  )
}
