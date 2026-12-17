import { IconSetProvider } from "@eve-super-agent/ui/components/icon"

import { AuthShell } from "@/components/auth/auth-shell"

// The access screens (A1 to A11): one shell, the form of each page inside it. Their icons are Hugeicons, the app's set
// (until the whole app is wrapped, the access pages say so here).
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <IconSetProvider set="hugeicons">
      <AuthShell>{children}</AuthShell>
    </IconSetProvider>
  )
}
