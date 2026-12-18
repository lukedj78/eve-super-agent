"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import {
  answerEve,
  chooseDevice,
  sendMessage,
  stopEve,
  takeOver,
} from "@/lib/browser-session/actions"
import type { BrowserPage } from "@/lib/browser-session/data"

import { BrowserSessionView } from "./d1-browser-session"
import { InteractionPromptView } from "./d3-interaction-prompt"

/**
 * A browser session (D1) with what the person does in it: write to Eve, stop it, pick where it works before the first
 * step, answer its question (D3), open a past screenshot, float the screen, and take over through a handoff (D2).
 */
export function BrowserSessionScreen({
  id,
  session,
  devicePreference,
  prompt,
  answer,
}: BrowserPage) {
  const handoff = useTranslations("Screens.D2")
  const router = useRouter()
  const [viewing, setViewing] = useState<string>()
  const [layout, setLayout] = useState<"docked" | "floating">("docked")
  const [pending, startTransition] = useTransition()
  const run = (write: () => Promise<unknown>) =>
    startTransition(async () => {
      await write()
    })
  return (
    <BrowserSessionView
      session={session}
      viewing={viewing}
      layout={layout}
      devicePreference={devicePreference}
      prompt={
        prompt && (
          <InteractionPromptView
            prompt={prompt}
            answer={answer}
            disabled={pending}
            onAnswer={(value) => run(() => answerEve(id, value))}
            onSkip={() => run(() => answerEve(id, ""))}
          />
        )
      }
      onSend={(text) => run(() => sendMessage(id, text))}
      onStop={() => run(() => stopEve(id))}
      onDeviceChange={(device) => run(() => chooseDevice(id, device))}
      onSelectShot={setViewing}
      onBackToLive={() => setViewing(undefined)}
      onLayoutChange={setLayout}
      onTakeOver={() =>
        run(async () => {
          const link = await takeOver(id, {
            need: handoff("askedNeed"),
            steps: [
              handoff("stepTake"),
              handoff("stepDo"),
              handoff("stepBack"),
            ],
          })
          if (link.ok) router.push(`/handoff/${link.token}`)
        })
      }
    />
  )
}
