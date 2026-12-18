"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { MessageFooter } from "@eve-super-agent/ui/components/message"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@eve-super-agent/ui/components/tooltip"

/**
 * Under a reply: copy it as the markdown it was written in, once it is finished; for an admin, open the stream
 * inspector (B16) under it, while it streams too.
 */
export function MessageActions({
  text,
  inspect,
}: {
  text?: string | undefined
  inspect?: { open: boolean; onToggle: () => void } | undefined
}) {
  const t = useTranslations("Chat.message")
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  const label = copied ? t("copied") : t("copy")
  return (
    <MessageFooter>
      {text && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(text)
                    .then(() => setCopied(true))
                    .catch(() => {})
                }}
              />
            }
          >
            <Icon name={copied ? "check" : "copy"} />
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      )}
      {inspect && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("inspect")}
                aria-pressed={inspect.open}
                onClick={inspect.onToggle}
              />
            }
          >
            <Icon name="terminal" />
          </TooltipTrigger>
          <TooltipContent>
            {inspect.open ? t("hideInspect") : t("inspect")}
          </TooltipContent>
        </Tooltip>
      )}
    </MessageFooter>
  )
}
