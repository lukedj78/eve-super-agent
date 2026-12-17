"use client"

import type { ReactNode } from "react"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@eve-super-agent/ui/components/attachment"
import { Icon } from "@eve-super-agent/ui/components/icon"

export type FileInfo = { name: string; type: string; size?: number }

/** "12 KB", in the page's language; the type when the size is not known. */
function detail(file: FileInfo, locale: string) {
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

/** The files of a message, or the ones waiting in the composer (then `onRemove` gives each a Remove button). */
export function Attachments({
  files,
  locale,
  onRemove,
  removeLabel,
  label,
}: {
  files: FileInfo[]
  locale: string
  onRemove?: (index: number) => void
  removeLabel?: (name: string) => string
  label: string
}): ReactNode {
  if (files.length === 0) return null
  return (
    <AttachmentGroup role="list" aria-label={label}>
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
              {detail(file, locale)}
            </AttachmentDescription>
          </AttachmentContent>
          {onRemove && removeLabel && (
            <AttachmentActions>
              <AttachmentAction
                aria-label={removeLabel(file.name)}
                onClick={() => onRemove(index)}
              >
                <Icon name="x" />
              </AttachmentAction>
            </AttachmentActions>
          )}
        </Attachment>
      ))}
    </AttachmentGroup>
  )
}
