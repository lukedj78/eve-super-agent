"use client"

import { useTranslations } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { startNewChat } from "@/lib/chat-history"

import { SharedCopyView, type SharedCopy } from "./b14-shared-copy"

const DRAFT_LENGTH = 500

/**
 * B14 on its page. Continue in my chat opens a new chat of one's own with a first message that names the copy and
 * carries its last answer, not sent until the person sends it: the copy itself stays as it was shared.
 */
export function SharedCopyScreen({
  copy,
  stopped,
}: {
  copy: SharedCopy
  stopped: boolean
}) {
  const t = useTranslations("Screens.B14")
  const router = useRouter()
  const start = (draft?: string) => {
    startNewChat()
    router.push(draft ? `/chat?draft=${encodeURIComponent(draft)}` : "/chat")
  }
  const last = copy.turns.findLast((turn) => turn.role === "assistant")
  const draft = () => {
    const head = t("continueDraft", { title: copy.title, answer: "" })
    const answer = last ? last.text.join(" ") : ""
    const room = Math.max(0, DRAFT_LENGTH - head.length - 1)
    return t("continueDraft", {
      title: copy.title,
      answer: answer.length > room ? `${answer.slice(0, room)}…` : answer,
    })
  }
  return (
    <SharedCopyView
      copy={copy}
      removed={stopped}
      onContinue={() => start(stopped ? undefined : draft())}
    />
  )
}
