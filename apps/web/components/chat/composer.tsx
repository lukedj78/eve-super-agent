"use client"

import { useState, type FormEvent } from "react"
import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"

type Props = {
  /** A turn is running: Send becomes Stop. */
  busy: boolean
  /** Catching up on a saved session: show the conversation but accept nothing yet. */
  disabled?: boolean
  onSend: (text: string) => void
  onStop: () => void
}

/** The message field. Enter sends, Shift+Enter breaks the line; the one primary action is Send. */
export function Composer({ busy, disabled, onSend, onStop }: Props) {
  const t = useTranslations("Chat.composer")
  const [text, setText] = useState("")
  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    const value = text.trim()
    if (!value || busy || disabled) return
    onSend(value)
    setText("")
  }
  return (
    <form onSubmit={submit}>
      <InputGroup>
        <InputGroupTextarea
          aria-label={t("label")}
          placeholder={t("placeholder")}
          rows={2}
          value={text}
          disabled={disabled}
          onValueChange={setText}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submit()
            }
          }}
        />
        <InputGroupAddon align="block-end">
          {busy ? (
            <InputGroupButton type="button" size="icon-sm" variant="outline" aria-label={t("stop")} className="ms-auto" onClick={onStop}>
              <Icon name="square" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              aria-label={t("send")}
              className="ms-auto"
              disabled={disabled || !text.trim()}
            >
              <Icon name="arrow-up" />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
