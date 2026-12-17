import { AuthShell } from "@/components/auth/auth-shell"

// The access screens (A1 to A9): one shell, the form of each page inside it.
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AuthShell>{children}</AuthShell>
}
