import { connection } from "next/server"
import { textSignInReady } from "@eve-super-agent/auth"

import { PhoneSignInForm } from "@/components/auth/phone-sign-in-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "phone.title")

// A4 of the wireframes: signing in by text, only where the deployment has agent numbers to text. Read on each request,
// so the deployment's settings decide, not the build's.
export default async function PhoneSignInPage() {
  await connection()
  return <PhoneSignInForm ready={textSignInReady()} />
}
