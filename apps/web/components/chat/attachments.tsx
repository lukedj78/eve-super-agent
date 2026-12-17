"use client"

import type { ReactNode } from "react"
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@eve-super-agent/ui/components/attachment"
import { Icon } from "@eve-super-agent/ui/components/icon"

export type FileInfo = { name: string; type: string; size?: number }

/** "12 KB", in the page's language; the type when the size is not known. */
export function fileDetail(file: FileInfo, locale: string) {
  if (file.size === undefined) return file.type
  const units = ["byte", "kilobyte", "megabyte"] as const
  let value = file.size
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[unit],
    unitDisplay: "narrow",
    maximumFractionDigits: 1,
  }).format(value)
}

/** The files of a message. */
export function Attachments({
  files,
  locale,
  label,
}: {
  files: FileInfo[]
  locale: string
  label: string
}): ReactNode {
  if (files.length === 0) return null
  return (
    <AttachmentGroup role="list" aria-label={label} className="max-w-full">
      {files.map((file, index) => (
        <Attachment key={`${file.name}-${index}`} size="sm" role="listitem">
          <AttachmentMedia>
            <Icon
              name={file.type.startsWith("image/") ? "image" : "file-text"}
            />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
            <AttachmentDescription>
              {fileDetail(file, locale)}
            </AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      ))}
    </AttachmentGroup>
  )
}
