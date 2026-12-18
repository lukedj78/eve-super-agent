import { hasLocale } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { notFound } from "next/navigation"
import * as rootParams from "next/root-params"

import { routing } from "./routing"
import { screenMessages } from "./screens"

export default getRequestConfig(async () => {
  const locale = await rootParams.locale()
  if (!hasLocale(routing.locales, locale)) notFound()
  const [base, screens] = await Promise.all([
    import(`../messages/${locale}.json`).then((m) => m.default),
    screenMessages(locale),
  ])
  return { locale, messages: { ...base, Screens: { ...base.Screens, ...screens } } }
})
