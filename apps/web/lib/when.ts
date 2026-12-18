import "server-only"

import { getFormatter, getTranslations } from "next-intl/server"

// When something happened, as the work pages write it: "Today 08:30", "Yesterday 16:20", "Dec 14, 09:12", or with
// `day` alone "Dec 14" for an older day. Today and yesterday are the reader's (the formatter's time zone).

export async function getWhen() {
  const [format, t] = await Promise.all([
    getFormatter(),
    getTranslations("Screens.E1"),
  ])
  const now = new Date()
  const dayOf = (date: Date) =>
    format.dateTime(date, { year: "numeric", month: "2-digit", day: "2-digit" })
  const today = dayOf(now)
  const yesterday = dayOf(new Date(now.getTime() - 24 * 3600_000))
  const time = (date: Date) =>
    format.dateTime(date, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
  return (date: Date, { day = false }: { day?: boolean } = {}) => {
    const on = dayOf(date)
    if (on === today) return `${t("today")} ${time(date)}`
    if (on === yesterday) return `${t("yesterday")} ${time(date)}`
    const date_ = format.dateTime(date, {
      month: "short",
      day: "numeric",
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    })
    return day ? date_ : `${date_}, ${time(date)}`
  }
}

/** A size as the files page writes it: 512 B, 84 KB, 2.4 MB. */
export async function getSize() {
  const format = await getFormatter()
  return (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${format.number(bytes / (1024 * 1024), { maximumFractionDigits: 1 })} MB`
      : bytes >= 1024
        ? `${format.number(Math.round(bytes / 1024))} KB`
        : `${format.number(bytes)} B`
}
