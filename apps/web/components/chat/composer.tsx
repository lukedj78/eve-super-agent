"use client"

import { useRef, useState, type ClipboardEvent, type FormEvent } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"

import { Attachments } from "./attachments"

// The files travel inline in the message (a data: URL each), so the whole message has to fit the request
// limit of a serverless function (4.5 MB, and base64 adds a third): three megabytes of files at most.
export const MAX_FILES = 5
export const MAX_TOTAL_BYTES = 3 * 1024 * 1024
const ACCEPT = "image/*,application/pdf,text/*,application/json"

type Props = {
  /** A turn is running: Send becomes Stop. */
  busy: boolean
  /** Catching up on a saved session: show the conversation but accept nothing yet. */
  disabled?: boolean
  onSend: (text: string, files: File[]) => void | Promise<void>
  onStop: () => void
}

/** The message field with attachments. Enter sends, Shift+Enter breaks the line; the one primary action is Send. */
export function Composer({ busy, disabled, onSend, onStop }: Props) {
  const t = useTranslations("Chat.composer")
  const locale = useLocale()
  const [text, setText] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [problem, setProblem] = useState<"tooMany" | "tooBig" | null>(null)
  const [sending, setSending] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  const add = (added: File[]) => {
    if (added.length === 0) return
    const next = [...files, ...added]
    if (next.length > MAX_FILES) return setProblem("tooMany")
    if (next.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES)
      return setProblem("tooBig")
    setProblem(null)
    setFiles(next)
  }

  const ready =
    (text.trim().length > 0 || files.length > 0) &&
    !busy &&
    !disabled &&
    !sending
  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!ready) return
    setSending(true)
    try {
      await onSend(text.trim(), files)
      setText("")
      setFiles([])
      setProblem(null)
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        onChange={(event) => {
          add(Array.from(event.target.files ?? []))
          event.target.value = ""
        }}
      />
      <InputGroup>
        {files.length > 0 && (
          <InputGroupAddon align="block-start">
            <Attachments
              files={files}
              locale={locale}
              label={t("files")}
              removeLabel={(name) => t("remove", { name })}
              onRemove={(index) => {
                setProblem(null)
                setFiles(files.filter((_, at) => at !== index))
              }}
            />
          </InputGroupAddon>
        )}
        <InputGroupTextarea
          aria-label={t("label")}
          placeholder={t("placeholder")}
          rows={2}
          value={text}
          disabled={disabled}
          onValueChange={setText}
          onPaste={(event: ClipboardEvent) => {
            const pasted = Array.from(event.clipboardData.files)
            if (pasted.length > 0) {
              event.preventDefault()
              add(pasted)
            }
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              void submit()
            }
          }}
        />
        <InputGroupAddon align="block-end">
          <InputGroupButton
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t("attach")}
            disabled={disabled}
            onClick={() => picker.current?.click()}
          >
            <Icon name="plus" />
          </InputGroupButton>
          {problem && (
            <span role="alert" className="text-caption text-(--destructive)">
              {t(`problem.${problem}`, {
                count: MAX_FILES,
                size: MAX_TOTAL_BYTES / 1024 / 1024,
              })}
            </span>
          )}
          {busy ? (
            <InputGroupButton
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label={t("stop")}
              className="ms-auto"
              onClick={onStop}
            >
              <Icon name="square" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              aria-label={t("send")}
              className="ms-auto"
              disabled={!ready}
            >
              <Icon name="arrow-up" />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
