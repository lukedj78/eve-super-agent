import "@eve-super-agent/ui/lib/ui-agent-fonts"
import "@eve-super-agent/ui/globals.css"

import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import { IconSetProvider } from "@eve-super-agent/ui/components/icon"

import { ThemeProvider } from "@/components/theme-provider"
import { routing } from "@/i18n/routing"

import { AgentHost } from "./agent-host"

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getLocale()
  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider>
          {/* Every Icon in the app draws Hugeicons (DESIGN.md, Icone); the kit's default is Lucide. */}
          <IconSetProvider set="hugeicons" stroke={1.5}>
            <ThemeProvider>{children}</ThemeProvider>
            <AgentHost />
          </IconSetProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
