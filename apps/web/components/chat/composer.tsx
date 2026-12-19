"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"

import {
  FileInput,
  FileInputDropzone,
  FileInputItem,
  FileInputItemRemove,
  FileInputList,
  FileInputTrigger,
  type FileRejection,
} from "@eve-super-agent/ui/components/file-input"

import { fileDetail } from "./attachments"

// The files travel inline in the message (a data: URL each), so the whole message has to fit the request
// limit of a serverless function (4.5 MB, and base64 adds a third): three megabytes of files at most.
export const MAX_FILES = 5
export const MAX_TOTAL_BYTES = 3 * 1024 * 1024
const ACCEPT = ["image/*", "application/pdf", "text/*", "application/json"]

type Props = {
  /** A turn is running: with the field empty Send becomes Stop; with words, Send adds them to the running turn (B2). */
  busy: boolean
  /** Catching up on a saved session: show the conversation but accept nothing yet. */
  disabled?: boolean
  /** Says why the field is off, when it is (B11). */
  placeholder?: string | undefined
  /** Beside the attach button: the connections menu (B10). */
  tools?: ReactNode
  /** Before Send: where Eve works in this chat (B1). */
  device?: ReactNode
  onSend: (text: string, files: File[]) => void | Promise<void>
  onStop: () => void
  /** Text to start from, typed by nothing yet (setup's first task): the person reads it and sends it themselves. */
  draft?: string
}

/**
 * The message field with attachments, on one row as boards B1 and B2 draw it: attach, the field (one line that grows
 * with the text), Send. Enter sends, Shift+Enter breaks the line; the one primary action is Send.
 */
export function Composer({
  busy,
  disabled,
  onSend,
  onStop,
  draft,
  placeholder,
  tools,
  device,
}: Props) {
  const t = useTranslations("Chat.composer")
  const locale = useLocale()
  const [text, setText] = useState(draft ?? "")
  const [files, setFiles] = useState<File[]>([])
  const [problem, setProblem] = useState<"tooMany" | "tooBig" | "type" | null>(
    null
  )
  const [sending, setSending] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)

  const reject = (rejected: readonly FileRejection[]) => {
    const reasons = rejected.flatMap((item) => item.reasons)
    if (reasons.includes("too-many-files")) setProblem("tooMany")
    else if (reasons.includes("file-too-large")) setProblem("tooBig")
    else setProblem("type")
  }

  const written = text.trim().length > 0 || files.length > 0
  const ready = written && !disabled && !sending
  // While Eve answers, words in the field steer the running turn: eve's web channel joins them to it.
  const stop = busy && !written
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
      <FileInput
        multiple
        accept={ACCEPT}
        maxFiles={MAX_FILES}
        maxSize={MAX_TOTAL_BYTES}
        disabled={disabled}
        value={files}
        onValueChange={(value, details) => {
          if (
            value.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES
          ) {
            details.cancel()
            setProblem("tooBig")
            return
          }
          setProblem(null)
          setFiles([...value])
        }}
        onReject={reject}
      >
        <FileInputDropzone
          target="document"
          data-variant="overlay"
          aria-hidden="true"
        >
          <Icon name="upload" />
          <p>{t("drop")}</p>
        </FileInputDropzone>
        <InputGroup>
          {files.length > 0 && (
            <InputGroupAddon align="block-start">
              <FileInputList aria-label={t("files")} className="w-full">
                <FileInputItem>
                  {({ file }) => (
                    <>
                      <Icon
                        name={
                          file.type.startsWith("image/") ? "image" : "file-text"
                        }
                      />
                      <span
                        data-slot="file-input-item-name"
                        className="min-w-0 flex-1 truncate"
                      >
                        {file.name}
                      </span>
                      <span
                        data-slot="file-input-item-size"
                        className="text-muted-foreground"
                      >
                        {fileDetail(file, locale)}
                      </span>
                      <FileInputItemRemove
                        aria-label={t("remove", { name: file.name })}
                      />
                    </>
                  )}
                </FileInputItem>
              </FileInputList>
            </InputGroupAddon>
          )}
          <InputGroupTextarea
            ref={field}
            inline
            aria-label={t("label")}
            placeholder={
              placeholder ?? (busy ? t("steerPlaceholder") : t("placeholder"))
            }
            value={text}
            disabled={disabled}
            onValueChange={setText}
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
          <InputGroupAddon align="inline-start">
            <FileInputTrigger
              variant="ghost"
              size="icon-sm"
              aria-label={t("attach")}
            >
              <Icon name="plus" />
            </FileInputTrigger>
            {tools}
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            {device}
            {stop ? (
              <InputGroupButton
                type="button"
                size="sm"
                variant="outline"
                onClick={onStop}
              >
                <Icon name="square" />
                {t("stop")}
              </InputGroupButton>
            ) : (
              <InputGroupButton
                type="submit"
                size="sm"
                variant="default"
                disabled={!ready}
              >
                {t("send")}
              </InputGroupButton>
            )}
          </InputGroupAddon>
          {problem && (
            <InputGroupAddon align="block-end">
              <span role="alert" className="text-caption text-(--destructive)">
                {t(`problem.${problem}`, {
                  count: MAX_FILES,
                  size: MAX_TOTAL_BYTES / 1024 / 1024,
                })}
              </span>
            </InputGroupAddon>
          )}
        </InputGroup>
      </FileInput>
    </form>
  )
}
