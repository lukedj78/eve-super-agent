"use client"

import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"

// B1 · Where Eve works (T25's device picker, written our own way): in the composer of a chat, beside Send, while the
// workspace has the browser module on. Auto lets Eve choose when the task needs a screen; Browser keeps it in a
// browser; Desktop, a whole computer, waits for a desktop engine and says so. The choice is fixed once the first
// message is sent, and the chat keeps it (the agent's browser reads it as it starts). DESIGN.md, "La chat, nuova (B1)".

export const DEVICES = ["auto", "browser", "desktop"] as const
export type Device = (typeof DEVICES)[number]

/** The composer's choice: what is picked, and whether it can still change. */
export type DeviceChoice = { value: Device; fixed: boolean }

/** No desktop engine yet (the agent's browser runs on Browserbase or a local Chromium): Desktop shows, off. */
export const DESKTOP_READY = false

export function DevicePicker({
  choice,
  onChange,
}: Readonly<{
  choice: DeviceChoice
  onChange?: ((device: Device) => void) | undefined
}>) {
  const t = useTranslations("Screens.B1.device")
  const items = DEVICES.map((value) => ({ value, label: t(value) }))
  return (
    <Select
      items={items}
      value={choice.value}
      disabled={choice.fixed}
      onValueChange={(next) => {
        if (
          typeof next === "string" &&
          (DEVICES as readonly string[]).includes(next)
        )
          onChange?.(next as Device)
      }}
    >
      <SelectTrigger
        size="sm"
        appearance="ghost"
        chevron="wide"
        aria-label={choice.fixed ? t("fixedLabel") : t("label")}
        title={choice.fixed ? t("fixed") : undefined}
      >
        <span className="flex items-center gap-1.5">
          <Icon name="monitor" />
          {/* On a phone the one-line composer keeps the icon; the word stays for screen readers. */}
          <span className="max-sm:sr-only">
            <SelectValue />
          </span>
        </span>
      </SelectTrigger>
      <SelectContent side="top" align="end">
        {DEVICES.map((value) => (
          <SelectItem
            key={value}
            value={value}
            disabled={value === "desktop" && !DESKTOP_READY}
          >
            {value === "desktop" && !DESKTOP_READY
              ? t("desktopSoon")
              : t(value)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
