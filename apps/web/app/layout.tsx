import "@eve-super-agent/ui/lib/ui-agent-fonts"
import "@eve-super-agent/ui/globals.css"

import { ThemeProvider } from "@/components/theme-provider"
import { AgentHost } from "./agent-host"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <AgentHost />
      </body>
    </html>
  )
}
