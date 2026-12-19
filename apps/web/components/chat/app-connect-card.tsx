"use client"

import { useEffect, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"

import {
  ConnectCard,
  type ConnectStage,
} from "@/components/screens/chat/b7-connect-prompt"
import type { ConnectOffer } from "@/lib/chat/answer-parts"

// B7 in the live chat: Eve offered to connect one of the person's apps (`offer_connection`). The card says what Eve
// will and will not be able to do with it; Connect opens the app's own sign-in in a tab of its own and the card waits,
// asking again whenever the person comes back to the page. Once the app is connected the chat tells Eve so, for the
// person, and Eve goes on; Skip tells Eve to go on without it. Only the latest reply's card speaks for the person.

const CHECK_EVERY_MS = 4000

function texts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((line): line is string => typeof line === "string")
    : []
}

export function AppConnectCard({
  offer,
  latest,
  disabled,
  onSay,
}: {
  offer: ConnectOffer
  /** The card is under the conversation's last reply: what it says goes to Eve. */
  latest: boolean
  disabled: boolean
  onSay: (text: string) => void
}) {
  const t = useTranslations("Chat.connect")
  const names = useTranslations("Screens.G2.service")
  const locale = useLocale()
  const app = names(`${offer.service}.name`)
  const [connected, setConnected] = useState(false)
  const [started, setStarted] = useState(false)
  const said = useRef(false)

  useEffect(() => {
    if (connected) return
    let live = true
    const check = async () => {
      try {
        const response = await fetch(`/api/integrations/${offer.service}`, {
          cache: "no-store",
        })
        if (!response.ok) return
        const body: unknown = await response.json()
        if (
          live &&
          typeof body === "object" &&
          body !== null &&
          "connected" in body &&
          body.connected === true
        )
          setConnected(true)
      } catch {
        // Offline or the session ended: the card keeps waiting, and the next check asks again.
      }
    }
    void check()
    window.addEventListener("focus", check)
    const timer = started
      ? window.setInterval(() => void check(), CHECK_EVERY_MS)
      : undefined
    return () => {
      live = false
      window.removeEventListener("focus", check)
      if (timer !== undefined) window.clearInterval(timer)
    }
  }, [offer.service, connected, started])

  useEffect(() => {
    if (!connected || !started || !latest || said.current) return
    said.current = true
    onSay(t("connectedSay", { app }))
  }, [connected, started, latest, onSay, t, app])

  const stage: ConnectStage = connected
    ? "connected"
    : started
      ? "connecting"
      : "waiting"
  return (
    <ConnectCard
      prompt={{
        app,
        reason: offer.reason,
        can: texts(t.raw(`can.${offer.service}`)),
        cannot: texts(t.raw(`cannot.${offer.service}`)),
      }}
      stage={stage}
      onConnect={() => {
        window.open(
          `/api/integrations/${offer.service}/start?locale=${locale}`,
          "_blank",
          "noopener,noreferrer"
        )
        setStarted(true)
      }}
      onSkip={
        latest && !disabled && !started
          ? () => onSay(t("skipSay", { app }))
          : undefined
      }
    />
  )
}
