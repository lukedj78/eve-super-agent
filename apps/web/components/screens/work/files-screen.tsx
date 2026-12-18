"use client"

import { useTranslations } from "next-intl"
import { useEffect, useRef, useState, useTransition } from "react"

import { useRouter } from "@/i18n/navigation"
import { copyDriveAgain, saveToDrive, uploadFile } from "@/lib/drive/actions"

import {
  FilesView,
  type DriveFile,
  type DriveSave,
  type DriveSnapshot,
} from "./e3-files"

const TRIES = 3
/** The drive's limit (DRIVE_MAX_BYTES): a bigger file is refused here, before it travels. */
const MAX_BYTES = 4 * 1024 * 1024
const WAIT_SECONDS = 5

/**
 * The files page (E3) with its writes: an upload from the person's computer, Save to drive (tried again every five
 * seconds while the drive is busy, three tries in all), and Copy again.
 */
export function FilesScreen({
  files,
  snapshot,
}: {
  files: DriveFile[]
  snapshot: DriveSnapshot
}) {
  const t = useTranslations("Screens.E3")
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [uploading, startUpload] = useTransition()
  const [refreshing, startRefresh] = useTransition()
  const [uploadFailure, setUploadFailure] = useState<string>()
  const [save, setSave] = useState<DriveSave>({ state: "idle" })
  const [saving, setSaving] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  useEffect(() => () => clearInterval(timer.current), [])

  const trySave = async (attempt: number) => {
    setSaving(true)
    const result = await saveToDrive()
    setSaving(false)
    if (result.ok) {
      setSave({ state: "idle" })
      router.refresh()
      return
    }
    if (!result.busy || attempt >= TRIES) {
      setSave({ state: "failed" })
      return
    }
    let retryIn = WAIT_SECONDS
    setSave({ state: "busy", attempt: attempt + 1, of: TRIES, retryIn })
    clearInterval(timer.current)
    timer.current = setInterval(() => {
      retryIn -= 1
      if (retryIn > 0) {
        setSave({ state: "busy", attempt: attempt + 1, of: TRIES, retryIn })
        return
      }
      clearInterval(timer.current)
      void trySave(attempt + 1)
    }, 1000)
  }

  const busy = saving || save.state === "busy"
  return (
    <>
      <FilesView
        files={
          busy
            ? files.map((file) =>
                file.state === "saved" ? file : { ...file, state: "saving" }
              )
            : files
        }
        snapshot={snapshot}
        save={save}
        saving={saving}
        uploading={uploading}
        uploadFailure={uploadFailure}
        refreshing={refreshing}
        onUpload={() => input.current?.click()}
        onSave={() => {
          if (busy) return
          clearInterval(timer.current)
          setSave({ state: "idle" })
          void trySave(1)
        }}
        onRefresh={() =>
          startRefresh(async () => {
            await copyDriveAgain()
            router.refresh()
          })
        }
      />
      <input
        ref={input}
        type="file"
        hidden
        aria-label={t("upload")}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ""
          if (!file) return
          if (file.size > MAX_BYTES)
            return setUploadFailure(t("errors.size"))
          setUploadFailure(undefined)
          startUpload(async () => {
            const form = new FormData()
            form.set("file", file)
            const result = await uploadFile(form).catch(() => ({
              ok: false as const,
              error: "generic",
            }))
            if (!result.ok) setUploadFailure(t(`errors.${result.error}`))
          })
        }}
      />
    </>
  )
}
