import { connection } from "next/server"
import { textSignInReady } from "@eve-super-agent/auth"

import { SignInForm } from "@/components/auth/sign-in-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "signIn.title")

// A1 of the wireframes. The phone way in (A4) shows only where the deployment has agent numbers to text.
export default async function SignInPage() {
  await connection()
  return <SignInForm phone={textSignInReady()} />
}
